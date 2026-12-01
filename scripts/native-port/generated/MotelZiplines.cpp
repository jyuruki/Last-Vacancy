#include "MotelZiplines.h"
#include "MotelRoom.h"
#include "MotelNature.h"

namespace
{
    int LineBudget(int32 Seed)
    {
        uint32 Mix=uint32(Seed)^0x97f43b15u;
        Mix^=Mix>>16;Mix*=0x7feb352du;Mix^=Mix>>15;Mix*=0x846ca68bu;Mix^=Mix>>16;
        return int((Mix>>23)&7u);
    }

    double Treetop(const TArray<FVector4>& Trees,FVector P)
    {
        double Top=-DBL_MAX;
        for(const auto& Tree:Trees){
            const double R=Tree.W*.34+52.;
            const double D=FMath::Square(P.X-Tree.X)+FMath::Square(P.Y-Tree.Y);
            if(D<R*R)Top=FMath::Max(Top,Tree.Z+Tree.W);
        }
        return Top;
    }

    bool CableIsClear(UWorld* World,const FMotelZipline& Line)
    {
        const FCollisionObjectQueryParams Static(ECC_WorldStatic);
        const auto Body=FCollisionShape::MakeCapsule(35.f,89.f);
        const FVector Hang(0,0,118.);
        for(int I=1;I<Line.Cable.Num();++I)
            if(World->SweepTestByObjectType(Line.Cable[I-1]-Hang,Line.Cable[I]-Hang,FQuat::Identity,Static,Body))return false;
        return true;
    }
}

void AMotelRoom::BuildZiplines()
{
    const bool Wild=FMotelLayout::IsWildNatureSeed(LayoutSeed);
    if(!Wild && !FMotelLayout::IsSummitSeed(LayoutSeed))return;
    if(Wild && LineBudget(LayoutSeed)==0)return;
    using F=EFinish;
    auto TerrainAt=[&](FVector P){return Wild?Timberline::WildGround(LayoutSeed,P):Timberline::AlpineGround(LayoutSeed,P);};
    // Land on the trail, never inside a boulder, hillside or a ranger kiosk.
    auto FindFoot=[&](FVector Preferred,FVector& Result){
        FCollisionQueryParams Q;
        for(double Radius:{0.,65.,130.,230.,360.,505.})for(int I=0;I<(Radius?12:1);++I){
            const double A=I*PI/6.;
            const FVector P=TerrainAt(Preferred+FVector(FMath::Cos(A)*Radius,FMath::Sin(A)*Radius,0.));
            FHitResult Hit;
            if(!GetWorld()->LineTraceSingleByObjectType(Hit,P+FVector(0,0,105.),P-FVector(0,0,120.),
                FCollisionObjectQueryParams(ECC_WorldStatic),Q) || Hit.ImpactNormal.Z<.72 || FMath::Abs(Hit.ImpactPoint.Z-P.Z)>48.)continue;
            if(Layout.At(P)!=Layout.At(Preferred) || (Wild && Treetop(GetWildCanopy(),P)>P.Z+145.))continue;
            if(!GetWorld()->OverlapAnyTestByObjectType(Hit.ImpactPoint+FVector(0,0,115.),FQuat::Identity,
                FCollisionObjectQueryParams(ECC_WorldStatic),FCollisionShape::MakeCapsule(47.f,86.f),Q)){Result=Hit.ImpactPoint;return true;}
        }
        Result=TerrainAt(Preferred);return !Wild;
    };
    auto Add=[&](const TCHAR* First,FVector A,const TCHAR* Second,FVector B,bool AcrossLake=false){
        FMotelZipline Line;
        Line.Names[0]=First;Line.Names[1]=Second;
        Line.Feet[0]=A;Line.Feet[1]=B;
        if(!Wild){FindFoot(A,Line.Feet[0]);FindFoot(B,Line.Feet[1]);}
        const FVector Heading=(B-A).GetSafeNormal2D(),Cross(-Heading.Y,Heading.X,0.);
        Line.Areas[0]=Layout.At(A);Line.Areas[1]=Layout.At(B);
        const int Spans=AcrossLake?3:FMath::Max(2,FMath::CeilToInt(FVector::Dist2D(A,B)/2400.));
        TArray<FVector> Supports;
        for(int I=0;I<=Spans;++I){
            const double T=AcrossLake && I==1?.18:AcrossLake && I==2?.82:double(I)/Spans;
            const FVector Ground=TerrainAt(FMath::Lerp(Line.Feet[0],Line.Feet[1],T));
            FVector Top=FMath::Lerp(Line.Feet[0],Line.Feet[1],T)+FVector(0,0,248.);
            if(I>0 && I<Spans){
                // Pylons keep the line clear of uneven rock and the forest canopy.
                const bool Wooded=Wild?Ground.Z<Timberline::Wildland(LayoutSeed).ForestCeiling:Ground.Y<10800.;
                Top.Z=FMath::Max(Top.Z,Ground.Z+(Wooded?1360.:560.));
            }
            Supports.Add(Top);
        }
        // Check the entire hanging span; a rock rib can crest between pylon sites.
        for(int I=1;I<Supports.Num();++I){
            const bool FixedA=I==1, FixedB=I==Spans;
            const int Samples=Wild?FMath::Max(32,FMath::CeilToInt(FVector::Dist2D(Supports[I-1],Supports[I])/58.)):32;
            for(int K=1;K<Samples;++K){
                const double T=double(K)/Samples;
                const FVector P=FMath::Lerp(Supports[I-1],Supports[I],T);
                double Clearance=TerrainAt(P).Z;
                if(Wild){
                    FHitResult Hit;
                    const FVector High(P.X,P.Y,Clearance+4200.),Low(P.X,P.Y,Clearance-260.);
                    if(GetWorld()->SweepSingleByObjectType(Hit,High,Low,FQuat::Identity,FCollisionObjectQueryParams(ECC_WorldStatic),
                        FCollisionShape::MakeSphere(40.f)))Clearance=FMath::Max(Clearance,Hit.Location.Z-30.);
                    Clearance=FMath::Max(Clearance,Treetop(GetWildCanopy(),P));
                    // A long span can cross a wooded ravine outside the trail
                    // network. Its background conifers reach 815cm above grade.
                    const auto& Reserve=Timberline::Wildland(LayoutSeed);
                    const auto Slot=FIntPoint(FMath::RoundToInt(P.X/Reserve.Spacing),FMath::RoundToInt(P.Y/Reserve.Spacing));
                    const auto Soil=TerrainAt(P).Z;
                    if(!Reserve.AlpineOnly && Soil<Reserve.ForestCeiling && !Reserve.Sites.Contains(Slot))
                        Clearance=FMath::Max(Clearance,Soil+825.);
                }
                const double Needed=Clearance+228.+175.*T*(1.-T)-P.Z;
                if(Needed<=0.)continue;
                if(!FixedA)Supports[I-1].Z+=Needed/(FixedB?1.-T:1.);
                if(!FixedB)Supports[I].Z+=Needed/(FixedA?T:1.);
            }
        }
        Line.Cable.Add(Supports[0]);
        for(int I=1;I<Supports.Num();++I){
            for(int K=1;K<=8;++K){
                const double T=K/8.;
                const FVector P=FMath::Lerp(Supports[I-1],Supports[I],T)-FVector(0,0,175.*T*(1.-T));
                const FVector Last=Line.Cable.Last();
                Line.Length+=FVector::Distance(Last,P);Line.Cable.Add(P);
            }
        }
        if(Wild){
            for(int I=1;I<Supports.Num();++I){
                const auto Span=Supports[I]-Supports[I-1];
                if(FMath::Abs(Span.Z)>Span.Size2D()*2.2)return false;
            }
            if(!CableIsClear(GetWorld(),Line))return false;
        }
        for(int End=0;End<2;++End){
            const FVector Foot=Line.Feet[End],Top=Foot+FVector(0,0,248.);
            for(double Hand:{-1.,1.}){
                const FVector Pad=TerrainAt(Foot+Cross*(Hand*96.));
                Pipe(F::Coal,Pad-FVector(0,0,18.),Top+Cross*(Hand*81.),16.);
                Pipe(F::Rust,Pad+FVector(0,0,65.),Pad+FVector(0,0,125.),19.);
                Pipe(F::Steel,Top+Cross*(Hand*32.),Top+Cross*(Hand*80.)-FVector(0,0,45.),6.);
            }
            Pipe(F::Rust,Top-Cross*100.,Top+Cross*100.,21.);
            const FVector Signal=Top+Cross*83.;
            Shape(Ball,F::Bulb,Signal+FVector(0,0,15.),FVector(13,13,19));
            // The handle and its yellow trolley hang directly above the boarding spot.
            Pipe(F::Steel,Top+Heading*16.,Top+Heading*16.-FVector(0,0,40.),5.);
            Pipe(F::Brass,Top+Heading*16.-Cross*24.-FVector(0,0,40.),Top+Heading*16.+Cross*24.-FVector(0,0,40.),7.);
            Shape(Round,F::Brass,Top+FVector(0,0,4.),FVector(30,30,12),FRotationMatrix::MakeFromZ(Cross).Rotator());
            const FVector In=Heading*(End?1.:-1.),Board=Foot+Cross*98.+FVector(0,0,145.);
            Box(F::Petrol,Board,{6.,112.,42.},In.Rotation());
            Lettering(TEXT("RESCUE LINE"),Board+In*4.+FVector(0,0,8.),In.Rotation().Yaw,9.f,FColor(255,224,145));
            Lettering(*Line.Names[1-End],Board+In*4.-FVector(0,0,9.),In.Rotation().Yaw,8.f,FColor::White);
        }
        for(int I=1;I<Spans;++I){
            const FVector Top=Supports[I],Ground=TerrainAt(Top);
            for(int Side:{-1,1}){
                Pipe(F::Steel,Ground+Cross*(Side*88.)-FVector(0,0,90.),Top+Cross*(Side*24.),13.);
                Pipe(F::Brass,Top+Cross*(Side*37.),Top-Cross*(Side*22.)-FVector(0,0,110.),6.);
            }
            Pipe(F::Coal,Top-Cross*55.,Top+Cross*55.,12.);
        }
        for(int I=1;I<Line.Cable.Num();++I){
            const auto A0=Line.Cable[I-1],B0=Line.Cable[I];
            Pipe(F::Coal,A0,B0,5.2f);
            Pipe(F::Steel,A0+Cross*13.,B0+Cross*13.,2.4f);
        }
        Ziplines.Add(MoveTemp(Line));return true;
    };
    if(Wild){
        const auto& Reserve=Timberline::Wildland(LayoutSeed);
        FRandomStream Draw(uint32(LayoutSeed)^0xa0847c21u);
        struct FSite {FString Label;FVector Foot;int Area;bool Peak;};
        TArray<FSite> Sites;
        for(int I=0;I<Layout.Rooms.Num();++I){
            const auto& R=Layout.Rooms[I];
            const auto* Peak=Reserve.Peaks.FindByPredicate([&](const auto& P){return P.Slot==R.Slot;});
            const auto AddSite=[&](FString Name,FVector Proposal,bool Summit){
                FVector Foot;
                if(!FindFoot(Proposal,Foot) || Sites.ContainsByPredicate([&](const auto& Site){
                    return FVector::DistSquared2D(Site.Foot,Foot)<FMath::Square(430.);
                }))return;
                Sites.Add({MoveTemp(Name),Foot,I,Summit});
            };
            FString Name=Timberline::Name(Timberline::Form(R));
            if(Peak){
                static const TCHAR* Shapes[]={TEXT("Horn"),TEXT("Whaleback"),TEXT("Arête"),TEXT("Table")};
                AddSite(Name+TEXT(" ")+Shapes[int(Peak->Shape)],Peak->Crown,true);
            }
            const double Phase=Draw.FRandRange(-PI,PI);
            const FVector D(FMath::Cos(Phase),FMath::Sin(Phase),0.);
            AddSite(Name,R.Center+D*Draw.FRandRange(35.,230.),false);
            AddSite(Name+TEXT(" spur"),R.Center-D*Draw.FRandRange(590.,960.),false);
        }
        struct FPair{int A,B,Kind;float Rank;};
        TArray<FPair> Choices;
        for(int I=0;I<Sites.Num();++I)for(int J=0;J<I;++J){
            const auto& A=Sites[I];const auto& B=Sites[J];
            const double Span=FVector::Dist2D(A.Foot,B.Foot);
            if(A.Area==B.Area || Span<2440. || Span>45000.)continue;
            Choices.Add({I,J,int(A.Peak)+int(B.Peak),Draw.FRand()+(Layout.Connection(A.Area,B.Area)==INDEX_NONE?.30f:0.f)});
        }
        Choices.Sort([](const FPair& A,const FPair& B){return A.Rank>B.Rank;});
        TSet<int> Used;TSet<FIntPoint> AreaPairs;
        const int Count=LineBudget(LayoutSeed),First=Draw.RandRange(0,2);
        for(int K=0;K<Count;++K){
            // Big installations link summit to summit where possible, with other
            // runs drawing independent forest, mixed and high-country shortcuts.
            const int Preferred=Count>=4 && K==0?2:(First+K)%3;
            bool Placed=false;
            for(int Pass=0;Pass<2 && !Placed;++Pass)for(auto& Choice:Choices){
                if(Choice.A==INDEX_NONE || Used.Contains(Choice.A) || Used.Contains(Choice.B) ||
                    (Pass==0 && Choice.Kind!=Preferred))continue;
                const auto& A=Sites[Choice.A];const auto& B=Sites[Choice.B];
                const FIntPoint Pair(FMath::Min(A.Area,B.Area),FMath::Max(A.Area,B.Area));
                if(AreaPairs.Contains(Pair))continue;
                if(Add(*A.Label,A.Foot,*B.Label,B.Foot)){
                    Used.Add(Choice.A);Used.Add(Choice.B);AreaPairs.Add(Pair);Placed=true;break;
                }
                Choice.A=INDEX_NONE;
            }
            if(!Placed)break;
        }
        UE_LOG(LogTemp,Display,TEXT("TIMBERLINE_CABLES seed=%d lines=%d planned=%d"),LayoutSeed,Ziplines.Num(),Count);
        return;
    }
    Add(TEXT("GLASSHORN"),Timberline::SummitPoint(LayoutSeed,.985),TEXT("HIGH RIDGE"),Timberline::RidgePoint(true,.33));
    Add(TEXT("HIGH RIDGE"),Timberline::RidgePoint(true,.68),TEXT("WEST SHORE"),FVector(-2580.,576.,0.));
    Add(TEXT("WEST SHORE"),FVector(-2580.,-475.,0.),TEXT("EAST SHORE"),FVector(2580.,255.,0.),true);
}
