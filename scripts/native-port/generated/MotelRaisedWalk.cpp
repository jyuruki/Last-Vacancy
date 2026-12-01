#include "MotelRoom.h"

// The timber loading deck doubles as a short raised route through the motor court.
// Each exposed edge has shallow risers that both character capsules can traverse.
void AMotelRoom::BuildRaisedWalk(int Room)
{
    using F=EFinish;
    CourtDeckX.Reset();
    for(const double X:{468.,278.,92.,-98.,-286.,-470.})
    {
        if(CanFurnish(Room,{X,-314.},{219.,149.}))
        {
            CourtDeckX=X;
            break;
        }
    }
    if(!CourtDeckX.IsSet())return;
    const FVector2D C(CourtDeckX.GetValue(),-314.);
    constexpr int Steps=6;
    constexpr float Rise=14;
    for(int I=0;I<Steps;++I)
    {
        const float Width=438.f-26.f*I, Depth=298.f-25.f*I, Top=Rise*(I+1);
        Box(I==Steps-1?F::Oak:F::Walnut,{C.X,C.Y,Top-Rise*.5f},{Width,Depth,Rise},FRotator::ZeroRotator,true);
        // Worn yellow nosing makes the changes of floor level visible under the court lights.
        Box(F::Brass,{C.X,C.Y+Depth*.5-3.,Top+.7},{Width-12.,5.,1.6});
        for(int End:{-1,1})Box(F::Oak,{C.X+End*(Width*.5-2.5),C.Y,Top+.7},{3.5,Depth-14.,1.6});
    }
    for(int Board=0;Board<13;++Board)
        Box(F::DarkWood,{C.X-145+Board*24.,C.Y,84.65},{2.,158.,1.5});
    // Leave the entire front and both stairheads clear. The sign and lamps sit on the back edge.
    for(int End:{-1,1})
    {
        const double X=C.X+End*143.;
        Box(F::Steel,{X,C.Y-79.,136},{8,10,104});
        Box(F::Brass,{X,C.Y-79.,190},{17,17,5});
        Shape(Ball,F::Bulb,{X,C.Y-79.,202},{18,18,20});
        Lamp({X,C.Y-65.,207},FColor(255,200,133),95.f,590.f);
    }
}
