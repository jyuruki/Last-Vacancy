#include "MotelNature.h"

void Timberline::AddMountainSites(TArray<FIntPoint>& Sites,FRandomStream& Draw,bool Procedural)
{
    Sites.Add({0,2}); // The climbing approach.
    Sites.Add({0,3}); // The ridge and forest fork.
    const FIntPoint Outwards[]={{-1,0},{1,0},{0,-1}};
    const int StandardOffsets[]={-1,1,0};
    for(int Side=0;Side<3;++Side){
        const FIntPoint Out=Outwards[Side],Along(-Out.Y,Out.X);
        const int Bend=Procedural?Draw.RandRange(-1,1):StandardOffsets[Side];
        const FIntPoint First=Out*2+Along*Bend;
        const int Turn=Bend==0?(Procedural && Draw.FRandRange(0.f,1.f)<.5f?-1:1):-Bend;
        Sites.Add(First);
        if(Procedural && Draw.RandRange(0,1)){
            // A traverse between two lake approaches, with a remote forest terminus.
            Sites.Add(First+Along*Turn);
            Sites.Add(First+Along*Turn+Out);
        }else{
            // Climb straight out of the basin before the trail bends along the contour.
            Sites.Add(First+Out);
            Sites.Add(First+Out+Along*Turn);
        }
    }
}

int Timberline::ChooseStartingTrail(const TArray<FMotelLayout::FRoom>& Rooms,int32 Seed)
{
    FRandomStream Draw(uint32(Seed)^0xc6f32a1bu);
    const int Region=Draw.RandRange(0,7);
    TArray<int> Candidates;
    for(int I=0;I<Rooms.Num();++I){
        const FIntPoint P=Rooms[I].Slot;
        const bool Mountain=P.X==0 && P.Y>=2;
        const bool RemoteWood=!Mountain && FMath::Max(FMath::Abs(P.X),FMath::Abs(P.Y))>=2;
        if(Region<3?Mountain:Region<6?RemoteWood:true)Candidates.Add(I);
    }
    return Candidates[Draw.RandRange(0,Candidates.Num()-1)];
}

int FMotelLayout::OpenTrailAtStart() const
{
    const auto& Start=Rooms[StartingRoom];
    int Best=INDEX_NONE;
    double BestScore=-1.;
    FRandomStream Draw(uint32(Start.DistrictSeed)^0x6a7ba4bdu);
    for(int I=0;I<Passages.Num();++I){
        const auto& P=Passages[I];
        if(P.A!=StartingRoom && P.B!=StartingRoom)continue;
        if(!Start.MountainTerrain)return I;
        const FIntPoint Other=Rooms[P.A==StartingRoom?P.B:P.A].Slot;
        if(Start.Slot.X==0 && Start.Slot.Y>=2 && Other.X==0 && Other.Y>=2)return I;
        const int Distance=FMath::Max(FMath::Abs(Other.X),FMath::Abs(Other.Y));
        const double Score=Draw.FRand()+.55*Distance;
        if(Score>BestScore){Best=I;BestScore=Score;}
    }
    return Best;
}
