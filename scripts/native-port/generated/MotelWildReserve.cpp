#include "MotelWildReserve.h"
#include "MotelNature.h"

namespace Timberline
{
    namespace
    {
        const FIntPoint Cardinal[]={{1,0},{0,1},{-1,0},{0,-1}};
        double Basin(const FWildReserve& W,FVector2D P)
        {
            const double U=P.Dot(W.RainDirection),V=P.Dot(FVector2D(-W.RainDirection.Y,W.RainDirection.X));
            return W.Base+205.*FMath::Sin(U/3600.+W.Phase)+134.*FMath::Cos(V/2610.-W.Phase)+
                98.*FMath::Sin((U+V*.23)/1700.+1.4*W.Phase)+36.*FMath::Cos((U*.46-V)/810.);
        }
        double PeakRelief(const FWildPeak& K,FVector2D P,double Phase)
        {
            const auto D=P-FVector2D(K.Crown);
            const double X=D.Dot(K.Axis),Y=D.Dot(FVector2D(-K.Axis.Y,K.Axis.X));
            const double A=X/K.Length,B=Y/K.Radius;
            // The same summit height may belong to a serrated arête, a glacially
            // rounded whaleback, a flat-topped mesa or a sharp pyramidal horn.
            double R=FMath::Sqrt(A*A+B*B);
            if(K.Shape==EPeakShape::Horn)R=.60*R+.40*(FMath::Abs(A)+FMath::Abs(B));
            if(K.Shape==EPeakShape::Table)R=.52*R+.48*FMath::Max(FMath::Abs(A),FMath::Abs(B));
            if(R>=1.07)return 0.;
            const double Crest=K.Shape==EPeakShape::Table?.14:K.Shape==EPeakShape::WhaleBack?.065:.018;
            const double U=FMath::Clamp((R-Crest)/(1.-Crest),0.,1.);
            const double Ridge=K.Shape==EPeakShape::WhaleBack?1.-FMath::SmoothStep(0.,1.,U):FMath::Square(1.-U)*(1.+.62*U);
            const double Flute=FMath::Sin(Y/1380.+Phase+X/3140.)*FMath::Cos(X/1950.-Phase);
            const double Ribbon=FMath::Sin(PI*FMath::Clamp(R,0.,1.));
            // A narrow summit pyramid stands above the much broader moraine.
            // Three spurs descend from it. Erosion has cut tapering gullies
            // into the intervening faces, leaving rock fins and snow aprons.
            const double Head=FMath::Max(0.,1.-(.72*FMath::Abs(A)+FMath::Abs(B))/.36);
            const double Prow=K.Shape==EPeakShape::Table?FMath::Min(Head*1.25,1.):Head;
            const double Theta=FMath::Atan2(B,A);
            const double Fault=FMath::Cos(Theta*3.+Phase+.66*FMath::Sin(2.*Theta)+R*3.6);
            const double Creases=FMath::SmoothStep(.045,.28,R)*(1.-FMath::SmoothStep(.63,.98,R));
            const double Chutes=-.12*FMath::Pow(FMath::Max(0.,1.-FMath::Abs(Fault)),1.5)*Creases;
            const double Buttress=.051*FMath::Pow(FMath::Max(0.,Fault),1.4)*Creases;
            return K.Rise*(Ridge+.235*Prow+Chutes+Buttress+.036*Ribbon*Flute);
        }
        double UncutHeight(const FWildReserve& W,FVector2D XY)
        {
            double Hill=0.;
            for(const auto& Peak:W.Peaks)Hill=FMath::Max(Hill,PeakRelief(Peak,XY,W.Phase));
            return Basin(W,XY)+Hill;
        }
        FVector HeightAt(const FWildReserve& W,FVector P)
        {
            const FVector2D XY(P);
            P.Z=UncutHeight(W,XY);
            if(W.Saddles.IsEmpty())return P;
            const auto Half=W.Spacing*.5;
            const FIntPoint Key(FMath::RoundToInt(P.X/Half),FMath::RoundToInt(P.Y/Half));
            if(const auto* Bed=W.Saddles.Find(Key)){
                const auto D=XY-FVector2D(Key)*Half;
                const double Reach=FMath::Min(1420.,W.Spacing*.235);
                const double Blend=1.-FMath::SmoothStep(565.,Reach,D.Size());
                P.Z=FMath::Lerp(P.Z,Bed->Z+FVector2D(*Bed).Dot(D),Blend);
            }
            return P;
        }
        void FormPasses(FWildReserve& W)
        {
            // Grade the full crossing, including the seeded lateral offset and
            // both approaches. The tapered margins rejoin the natural face.
            if(W.Peaks.IsEmpty())return;
            for(const auto& Site:W.Sites){
                for(const auto& Step:{FIntPoint(1,0),FIntPoint(0,1)}){
                    if(!W.Sites.Contains(Site+Step))continue;
                    const FIntPoint Key=Site*2+Step;
                    const auto Center=FVector2D(Key)*(W.Spacing*.5);
                    constexpr double Sample=335.;
                    const FVector2D DX(Sample,0),DY(0,Sample);
                    FVector2D Grade(UncutHeight(W,Center+DX)-UncutHeight(W,Center-DX),
                        UncutHeight(W,Center+DY)-UncutHeight(W,Center-DY));
                    Grade/=2.*Sample;
                    if(Grade.Size()>.53)Grade=Grade.GetSafeNormal()*.53;
                    W.Saddles.Add(Key,FVector(Grade,UncutHeight(W,Center)));
                }
            }
        }
        FWildReserve BuildWildland(int32 Seed)
        {
            FWildReserve W;W.Seed=Seed;
            FRandomStream S(uint32(Seed)^0xb107d98bu);
            const int Type=S.RandRange(0,7);
            W.AlpineOnly=Type>=6;
            const int Peaks=Type<2?0:Type<4?1:Type==4?2:Type==5?S.RandRange(2,4):S.RandRange(1,5);
            W.Spacing=Peaks==0?S.FRandRange(3100.,4220.):S.FRandRange(4730.,6100.);
            W.Base=W.AlpineOnly?S.FRandRange(6250.,8800.):S.FRandRange(155.,630.);
            W.ForestCeiling=W.AlpineOnly?W.Base-900.:S.FRandRange(2900.,3820.);
            W.Phase=S.FRandRange(-PI,PI);W.RainDirection={FMath::Cos(W.Phase),FMath::Sin(W.Phase)};
            // Grow out from a saddle or forest clearing. A short spine supplies
            // length and a four-way loop gives the player an early escape route.
            const FIntPoint Origin(S.RandRange(-2,2),S.RandRange(-2,2));
            const int Heading=S.RandRange(0,3);const auto Axis=Cardinal[Heading],Cross=Cardinal[(Heading+1)%4];
            for(FIntPoint Offset:{FIntPoint(0,0),Axis,Cross,Axis+Cross})W.Sites.Add(Origin+Offset);
            FIntPoint Tail=Origin;
            const int Run=S.RandRange(2,4);
            for(int I=0;I<Run;++I){Tail-=Axis;W.Sites.Add(Tail);if(I==1 && S.FRand()<.65f){Tail+=Cross*(S.FRand()<.5?-1:1);W.Sites.AddUnique(Tail);}}
            const int Count=FMotelLayout::SizedVenue(Seed)>=0?FMotelLayout::TargetSpaces(Seed):S.RandRange(14,19);
            while(W.Sites.Num()<Count){
                const auto Q=W.Sites[S.RandRange(0,W.Sites.Num()-1)]+Cardinal[S.RandRange(0,3)];
                if(W.Sites.Contains(Q))continue;
                int Neighbors=0;for(const auto& V:Cardinal)Neighbors+=W.Sites.Contains(Q+V);
                int Connections=0;for(const auto& Site:W.Sites)Connections+=W.Sites.Contains(Site+Cardinal[0])+W.Sites.Contains(Site+Cardinal[1]);
                // The original reserve kept its corridors in a single word. Preserve that layout on old seeds.
                if(Connections+Neighbors+Count-W.Sites.Num()-1>(FMotelLayout::SizedVenue(Seed)>=0?Count*2:29))continue;
                W.Sites.Add(Q);
            }
            TArray<FIntPoint> Chosen;
            for(int I=0;I<Peaks;++I){
                int Best=0;double Score=-1.;
                for(int J=0;J<W.Sites.Num();++J){
                    const auto Slot=W.Sites[J];if(Chosen.Contains(Slot))continue;
                    double Spread=Chosen.IsEmpty()?1.:DBL_MAX;
                    for(const auto& Other:Chosen)Spread=FMath::Min(Spread,FVector2D(Slot-Other).Size());
                    const double Choice=Spread*S.FRandRange(.79,1.16);
                    if(Choice>Score){Score=Choice;Best=J;}
                }
                auto& Peak=W.Peaks.AddDefaulted_GetRef();Peak.Slot=W.Sites[Best];Chosen.Add(Peak.Slot);
                const double Twist=S.FRandRange(-PI,PI);Peak.Axis={FMath::Cos(Twist),FMath::Sin(Twist)};
                Peak.Shape=static_cast<EPeakShape>(S.RandRange(0,3));
                Peak.Crown=FVector(FVector2D(Peak.Slot)*W.Spacing+FVector2D(S.FRandRange(-.21,.21),S.FRandRange(-.21,.21))*W.Spacing,0.);
                Peak.Rise=W.AlpineOnly?S.FRandRange(2570.,5290.):S.FRandRange(4400.,7650.);
                const double Stretch=Peak.Shape==EPeakShape::Arete?S.FRandRange(1.8,2.3):Peak.Shape==EPeakShape::WhaleBack?S.FRandRange(1.45,1.73):S.FRandRange(1.02,1.35);
                Peak.Radius=Peak.Rise*S.FRandRange(2.91,3.36);
                Peak.Length=Peak.Radius*Stretch;
            }
            FormPasses(W);
            for(auto& Peak:W.Peaks)Peak.Crown=HeightAt(W,Peak.Crown);
            W.Start=S.RandRange(0,W.Sites.Num()-1);
            if(W.AlpineOnly)W.Start=W.Sites.Find(W.Peaks[S.RandRange(0,W.Peaks.Num()-1)].Slot);
            return W;
        }
    }
    const FWildReserve& Wildland(int32 Seed)
    {
        static thread_local TOptional<FWildReserve> Active;
        if(!Active.IsSet() || Active->Seed!=Seed)Active=BuildWildland(Seed);
        return Active.GetValue();
    }
    FVector WildGround(int32 Seed,FVector P){return HeightAt(Wildland(Seed),P);}
    FMotelLayout MakeWildLayout(int32 Seed)
    {
        const auto& W=Wildland(Seed);FMotelLayout L;L.StartingRoom=W.Start;
        FRandomStream Draw(uint32(Seed)^0x69f4a37bu);
        int Lowest=INDEX_NONE;double Low=DBL_MAX;
        for(const auto& Site:W.Sites){
            auto& R=L.Rooms.AddDefaulted_GetRef();R.Module=FMotelLayout::NatureWing;R.Slot=Site;R.Height=2000;
            R.Half=FVector2D(W.Spacing*.5-65.);R.MountainTerrain=true;R.SnowSeed=Seed;
            R.Center=WildGround(Seed,FVector(FVector2D(Site)*W.Spacing,0.));
            R.DistrictSeed=Draw.RandHelper(MAX_int32);
            int Theme=Draw.RandRange(0,Landforms-1);
            if(R.Center.Z>W.ForestCeiling+350.){
                const int High[]={GraniteTor,Moraine,TalusGarden,FireLookout};
                Theme=High[Draw.RandRange(0,3)];
            }else if(Theme==Falls || Theme==CreekBend)Theme=AspenGlade;
            if(R.Center.Z<Low){Low=R.Center.Z;Lowest=L.Rooms.Num()-1;}
            R.District=Theme+Landforms*Draw.RandRange(0,Patterns-1);
        }
        if(!W.AlpineOnly && Lowest!=INDEX_NONE && Draw.FRand()>.19f){
            auto& Valley=L.Rooms[Lowest];
            Valley.District=CreekBend+Landforms*(Valley.District/Landforms);
            if(Draw.FRand()<.37f){
                int Second=INDEX_NONE;double Bed=DBL_MAX;
                for(int I=0;I<L.Rooms.Num();++I){
                    const auto& R=L.Rooms[I];
                    if(FVector::Dist2D(R.Center,Valley.Center)<W.Spacing*1.75 || R.Center.Z>W.ForestCeiling-150. || R.Center.Z>Bed)continue;
                    Bed=R.Center.Z;Second=I;
                }
                if(Second!=INDEX_NONE)L.Rooms[Second].District=CreekBend+Landforms*(L.Rooms[Second].District/Landforms);
            }
        }
        for(int I=0;I<L.Rooms.Num();++I){
            for(int Side:{1,3}){
                const auto N=FMotelLayout::Normal(Side);const int J=W.Sites.Find(W.Sites[I]+FIntPoint(int(N.X),int(N.Y)));
                if(J==INDEX_NONE)continue;
                auto& Gate=L.Passages.AddDefaulted_GetRef();Gate.A=I;Gate.B=J;Gate.SideA=Side;Gate.Outside=true;Gate.Style=FMotelLayout::DeliveryYard;
                const float Offset=Draw.FRandRange(-255.,255.);
                Gate.MouthA=WildGround(Seed,L.WallPoint(I,Side,Offset));Gate.MouthB=WildGround(Seed,L.WallPoint(J,Side^1,Offset));
                Gate.HalfWidth=230.;Gate.Path={Gate.MouthA,Gate.MouthB};Gate.Widths={230.,230.};Gate.GateDepth=65.;
            }
            const int Skip=Draw.RandRange(0,3);
            for(int Side=0;Side<4;++Side)if(Side!=Skip){
                const auto N=FMotelLayout::Normal(Side);const int Sign=Draw.FRand()<.5f?-1:1;
                auto& H=L.Entrances.AddDefaulted_GetRef();H.Room=I;H.Side=Side;H.Offset=Sign*W.Spacing*.27;
                H.Hand=1;H.Window=false;H.Depth=155.;
                const auto At=L.WallPoint(I,Side,H.Offset)-N*225.;
                H.Threshold=WildGround(Seed,At)+FVector(0,0,88.);
                H.Exit=WildGround(Seed,At-N*150.)+FVector(0,0,88.);H.Hidden=WildGround(Seed,At+N*132.)+FVector(0,0,88.);
            }
        }
        return L;
    }
}
