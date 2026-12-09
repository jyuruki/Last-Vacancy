#include "MotelCity.h"
#include "MotelCityPlan.h"
#include "MotelCityCountry.h"
#include "MotelCityArcade.h"
#include "MotelAtlas.h"
#include "MotelLayout.h"
#include "MotelRailService.h"

namespace
{
FBox2D Forecourt(const FMotelCityExit& Exit)
{
    const auto Hole=Exit.Hole();
    return {Hole.Min-FVector2D(570,530),Hole.Max+FVector2D(530,530)};
}

// Cut every pavement layer against the actual stair shaft, even where it
// crosses a parcel boundary. No collision sheet spans the top of the stairs.
void Pave(FCityMesh& M,const FMotelCity& City,const FMotelCityBlock& Block,
          FBox2D Area,double Height,FColor Color,bool Solid=false,bool StationPaving=false)
{
    TArray<FBox2D,TInlineAllocator<8>> Pieces;
    if(Area.Max.X<=Area.Min.X || Area.Max.Y<=Area.Min.Y)return;
    Pieces.Add(Area);
    for(int Id:Block.Exits){
        const auto Hole=(Solid || StationPaving)?City.Exits[Id].Hole():Forecourt(City.Exits[Id]);
        for(int I=Pieces.Num()-1;I>=0;--I){
            const FBox2D P=Pieces[I];
            if(!P.Intersect(Hole))continue;
            Pieces.RemoveAt(I);
            const FVector2D A=P.Min.ComponentMax(Hole.Min),B=P.Max.ComponentMin(Hole.Max);
            auto Add=[&](FVector2D L,FVector2D H){if(H.X>L.X && H.Y>L.Y)Pieces.Add(FBox2D(L,H));};
            Add(P.Min,{A.X,P.Max.Y});Add({B.X,P.Min.Y},P.Max);
            Add({A.X,P.Min.Y},{B.X,A.Y});Add({A.X,B.Y},{B.X,P.Max.Y});
        }
    }
    for(const auto& P:Pieces){
        const double Z=1500.+Height;
        if(Solid)M.Box(FVector(P.GetCenter(),Z-10.),FVector(P.GetSize(),20.),Color,true);
        else M.Quad(FVector(P.Min,Z),{P.Max.X,P.Min.Y,Z},FVector(P.Max,Z),{P.Min.X,P.Max.Y,Z},Color);
    }
}

void StationSquare(FCityMesh& M,const FMotelCity& City,const FMotelCityBlock& B,int Id)
{
    const auto& Exit=City.Exits[Id];
    const auto Plaza=Forecourt(Exit),Hole=Exit.Hole();
    // Clip in world coordinates so the paving bond, edge courses and tactile
    // junction stay continuous across road centerlines and four-way corners.
    auto Stone=[&](double X0,double Y0,double X1,double Y1,double H,FColor Color){
        const auto A=B.Bounds.Min.ComponentMax({X0,Y0}),D=B.Bounds.Max.ComponentMin({X1,Y1});
        if(A.X<D.X && A.Y<D.Y)Pave(M,City,B,{A,D},H,Color,false,true);
    };
    const double L=Plaza.Min.X,R=Plaza.Max.X,S=Plaza.Min.Y,N=Plaza.Max.Y;
    const FColor Granite(113,119,121),Sand(207,198,174),Bronze(187,146,83),Guide(238,183,53);
    Stone(L,S,R,N,1.,Granite);
    Stone(L+22.,S+22.,R-22.,N-22.,1.2,Bronze);
    Stone(L+29.,S+29.,R-29.,N-29.,1.4,Sand);
    if(M.Detail){
        constexpr int Rows=16,Columns=20;
        for(int J=0;J<Rows;++J){
            const double A=FMath::Lerp(S+29.,N-29.,J/double(Rows)),D=FMath::Lerp(S+29.,N-29.,(J+1.)/Rows);
            Stone(L+29.,A,R-29.,A+1.4,1.55,Granite);
            for(int K=1;K<=Columns;++K){
                const double X=FMath::Lerp(L+29.,R-29.,(K-(J%2)*.5)/Columns);
                Stone(X,A,X+1.4,D,1.55,Granite);
            }
        }
    }
    const double X=Exit.Landing().X,Y=Exit.Wall.Y;
    Stone(X-15.,S+29.,X+15.,N-29.,1.75,Guide);
    Stone(X,Y-15.,Hole.Min.X-54.,Y+15.,1.75,Guide);
    if(M.Detail)for(double D:{-8.,0.,8.}){
        Stone(X+D-1.,S+29.,X+D+1.,N-29.,1.82,{255,210,100});
        Stone(X+18.,Y+D-1.,Hole.Min.X-54.,Y+D+1.,1.82,{255,210,100});
    }
}

void StreetGuide(FCityMesh& M,const FMotelCity& City,const FMotelLayout& Layout,const FMotelCityBlock& B)
{
    // A two-sided direction board at the junction. Bearings are relative
    // to the reader, including the reverse face.
    const FVector2D P=B.Bounds.Min+FVector2D(B.Road[0]+119.,B.Road[2]+121.);
    if(!B.Road[0] || !B.Road[2] || City.Exits.ContainsByPredicate([&](const auto& E){return E.Hole().ExpandBy(710.).IsInside(P);}))return;
    const FVector Base(P,1500.),Z=FVector::UpVector;
    const FColor Ink(21,49,69),Metal(81,99,104),White(252,247,221),Gold(253,201,74);
    M.Box(Base+Z*150,{12,12,300},Metal,true);
    M.Box(Base+Z*276,{12,218,78},Ink);
    M.Box(Base+Z*316,{13,219,4},Gold);
    if(!M.Detail)return;
    int Second=INDEX_NONE;double Best=1e30;
    for(int I=0;I<City.Exits.Num();++I)if(I!=B.Station){
        const double D=FVector::DistSquared(Base,City.Exits[I].Landing());
        if(D<Best){Best=D;Second=I;}
    }
    for(int Side:{-1,1}){
        const FVector N(Side,0,0),Right(0,-Side,0);
        for(int Row=0;Row<2;++Row){
            const int Id=Row?Second:B.Station;if(Id<0)continue;
            const auto& E=City.Exits[Id];const FVector Delta=E.Landing()-Base;
            const FVector At=Base+Z*(293.-Row*35.)+N*7.;
            const FString Name=MotelAtlas::StationName(Layout.Rooms[E.Room]);
            M.Sign(At+Right*17,N,165,20,FString::Printf(TEXT("%s Stn   %dm"),*Name,FMath::RoundToInt(Delta.Size2D()/100)),White);
            const FVector A=At-Right*85;
            const FVector D=(Right*Delta.Dot(Right)-Z*Delta.Dot(N)).GetSafeNormal(),T=Right*D.Z-Z*D.Dot(Right);
            M.Quad(A-D*11-T*2,A+D*4-T*2,A+D*4+T*2,A-D*11+T*2,Gold);
            M.Quad(A+D*12,A-T*9,A+T*9,A+D*12,Gold);
        }
    }
}
}

void DrawCityStreet(FCityMesh& M,const FMotelCity& City,const FMotelLayout& Layout,int Index)
{
    const auto& B=City.Blocks[Index];const auto& R=B.Bounds;
    const FColor Asphalt(72,78,86),Stone(181,178,164),Paint(222,221,204),Curb(155,158,153);
    const FColor Walk[]={Stone,{194,174,148},{171,174,170},{180,183,158},{160,164,163},{179,170,164}};
    auto Tiles=[&](const FBox2D& Pad,FColor Base,double Height){
        if(!M.Detail || B.Rural())return;
        // Bonded concrete slabs continue around corners and along the back lanes.
        const double XStep=B.Theme==1?126.:166.,YStep=XStep*.55;
        FRandomStream Tone(B.Seed^0x24a3);
        for(double Y=Pad.Min.Y;Y<Pad.Max.Y;Y+=YStep){
            const bool Offset=int((Y-Pad.Min.Y)/YStep+.5)%2!=0;
            for(double X=Pad.Min.X-(Offset?XStep*.5:0.);X<Pad.Max.X;X+=XStep){
                const FVector2D A(FMath::Max(X,Pad.Min.X)+.8,Y+.8);
                const FVector2D D(FMath::Min(X+XStep,Pad.Max.X)-.8,FMath::Min(Y+YStep,Pad.Max.Y)-.8);
                const FColor Slab=(FLinearColor(Base)*Tone.FRandRange(.82f,1.06f)).ToFColorSRGB();
                Pave(M,City,B,{A,D},Height,Slab);
            }
        }
    };
    if(B.Lane.Num()){
        const FColor Surface=B.Rural()?FColor(111,147,83):B.District==ECityDistrict::Neon?FColor(93,88,103):Walk[B.Theme];
        Pave(M,City,B,R,0,Surface,true);
        Tiles(R,Surface,.42);
        if(B.Rural())DrawCityCountry(M,City,Index);else DrawCityLane(M,City,Index);
        DrawCityEdges(M,City,Index);
        return;
    }
    Pave(M,City,B,R,0,Asphalt,true);
    const FBox2D Pad(R.Min+FVector2D(B.Road[0],B.Road[2]),R.Max-FVector2D(B.Road[1],B.Road[3]));
    Pave(M,City,B,Pad,1.,B.Rural()?FColor(131,152,94):Walk[B.Theme]);
    Tiles(Pad,Walk[B.Theme],1.28);
    for(int S=0;S<4;++S){
        if(!B.Road[S] || IsCityArcade(City,Index,S))continue;
        const int Axis=S/2,U=1-Axis;const double Dir=(S&1)?-1.:1.,W=B.Road[S];
        const double Edge=((S&1)?R.Max:R.Min)[Axis],Lo=Pad.Min[U],Hi=Pad.Max[U];
        auto Strip=[&](double A,double D,double From,double To,double H,FColor Tint){
            FVector2D L,Higher;L[U]=From;Higher[U]=To;
            L[Axis]=Edge+Dir*(Dir>0?A:D);Higher[Axis]=Edge+Dir*(Dir>0?D:A);
            Pave(M,City,B,{L,Higher},H,Tint);
        };
        Strip(W,W+14,Lo,Hi,1.45,Curb);
        Strip(W-35,W-28,Lo+185,Hi-185,.42,Paint);
        for(double S0=Lo+295;S0<Hi-400;S0+=462.)Strip(0,4,S0,S0+192,.55,Paint);
        // Both halves start their zebra bars on the centre line.
        for(double T=14;T<W-26;T+=78){
            if(B.Road[2*U])Strip(T,FMath::Min(T+39,W-17),Lo+22,Lo+169,.65,Paint);
            if(B.Road[2*U+1])Strip(T,FMath::Min(T+39,W-17),Hi-169,Hi-22,.65,Paint);
        }
        if(!M.Detail)continue;
        Strip(W+142,W+145,Lo+160,Hi-160,1.57,Curb);
        for(double T=Lo+165;T<Hi-165;T+=98.)Strip(W+14,W+222,T,T+1.3,1.52,Curb);
        if(!B.Exits.IsEmpty()){
            Strip(W+187,W+215,Lo+224,Hi-224,1.65,{223,174,63});
            for(double K:{192.,199.,206.})Strip(W+K,W+K+2,Lo+224,Hi-224,1.73,{244,201,94});
        }
        for(double T=Lo+285;T<Hi-275;T+=1280.){
            Strip(W-24,W-2,T,T+51,.61,{53,59,62});
            for(double K=4;K<50;K+=7)Strip(W-22,W-4,T+K,T+K+2,.72,Curb);
        }
    }
    if(!M.CollisionOnly)for(int Id:B.Exits)StationSquare(M,City,B,Id);
    for(const auto& P:B.Piers){
        for(const auto& V:City.Bridges){
            const FVector Q(P,1500.);
            if(FMath::Abs(Q.Dot(V.Across)-V.Track)>1 || Q.Dot(V.Axis)<V.Start-6200 || Q.Dot(V.Axis)>V.End+6200)continue;
            const double Top=V.Floor-170.;
            M.Box(FVector(P,(1500.+Top)*.5),{144,144,Top-1500.},{172,174,166},true);
            M.Box(FVector(P,1538.),{172,172,76},{78,86,87},true);
            M.Box(FVector(P,Top-70.),{196,815,140},Curb,false,V.Axis.Rotation().Yaw);
            const FColor Band=MotelRail::Color(V.Service);
            M.Box(FVector(P,1750.),{147,147,51},Band);
            if(M.Detail){
                for(int K=0;K<3;++K)M.Box(FVector(P,1590.+K*17.),{146,146,8},{237,167,44});
                const FString Service=FString(MotelRail::Name(V.Service)).ToUpper()+TEXT(" LINE");
                // The tiled piers provide a continuous color trail on foot.
                const int Number=FMath::RoundToInt((V.Axis.Dot(Q)-V.Start+5600.)/1830.)+1;
                for(int Side:{-1,1}){
                    const FVector Face=V.Across*Side,Base=Q+Face*76.;
                    M.Sign(Base+FVector(0,0,250),Face,128,19,Service,FColor::White);
                    M.Sign(Base+FVector(0,0,202),Face,97,19,FString::Printf(TEXT("%c / %02d"),MotelRail::Code(V.Service),Number),{33,50,59});
                    const double Height=FMath::Min(305.,Top-1500.-440.);
                    M.Print(Base+FVector(0,0,295.+Height*.5),Face,125.,167.,
                        FString::Printf(TEXT("Poster%d"),(Number+V.Service*3)%12));
                }
            }
            break;
        }
    }
    StreetGuide(M,City,Layout,B);
    DrawCityEdges(M,City,Index);
    if(B.Rural()){DrawCityCountry(M,City,Index);return;}
    if(M.Skyline)return;
    if(B.Park)DrawCityGarden(M,B);
    DrawCityFurniture(M,City,Index);
    DrawCityArcade(M,City,Index);
}

