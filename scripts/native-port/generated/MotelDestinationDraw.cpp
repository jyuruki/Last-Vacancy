#include "MotelDestination.h"

namespace MotelDestination
{
    // One draw per rare destination per property, with at most two discoveries.
    // Presets use the fixed tour. Every ordinary design has the same draw weight.
    void DrawCatalog(bool Port,int32 Seed,TArray<int>& Destinations,FRandomStream& Geometry)
    {
        for(int I=0;I<OrdinaryDesigns;++I)Destinations.Add(I);
        FRandomStream Selection(Geometry.GetInitialSeed());
        for(int I=Destinations.Num()-1;I>0;--I)Destinations.Swap(I,Selection.RandRange(0,I));
        // Preserve the original 48-wing tour's placement stream when widening the catalog.
        for(int I=47;I>0;--I)Geometry.GetFraction();
        FRandomStream Discoveries(uint32(Seed)*2246822519u+3266489917u);
        constexpr float Chances[2][5]={{.05f,.03f,.02f,.04f,.005f},{.05f,.03f,.02f,.04f,.005f}};
        int Count=0;
        for(int I=0;I<5 && Count<2;++I)
        {
            if(Discoveries.FRand()>=Chances[int(Port)][I])continue;
            const int Slot=Discoveries.RandRange(Count,PerVisit-1);
            Destinations.Swap(Count,Slot);
            Destinations[Count++]=OrdinaryDesigns+I;
        }
        for(int I=PerVisit-1;I>0;--I)Destinations.Swap(I,Discoveries.RandRange(0,I));
    }
}
