#include "MotelRoom.h"

void AMotelRoom::BuildStarChart(FVector Center,FVector Across,FVector Face,double Width,bool Winter)
{
    // Flush inlaid charts on opposite faces of the instrument house.
    const FVector Up=FVector::UpVector;
    const FVector2D Orion[]={{-.36,.35},{.31,.28},{.12,.02},{0.,-.04},{-.11,-.10},{-.36,-.45},{.32,-.40}};
    const FVector2D Dipper[]={{-.43,.33},{-.24,.30},{-.09,.12},{.06,.08},{.35,.17},{.30,-.24},{.08,-.27}};
    const FIntPoint OrionLines[]={{0,1},{1,2},{2,3},{3,4},{4,0},{4,5},{2,6},{5,6}};
    const FIntPoint DipperLines[]={{0,1},{1,2},{2,3},{3,4},{4,5},{5,6},{6,3}};
    const auto Stars=Winter?MakeArrayView(Orion):MakeArrayView(Dipper);
    const TConstArrayView<FIntPoint> Lines=Winter?MakeArrayView(OrionLines):MakeArrayView(DipperLines);
    const auto Point=[&](int I){return Center+Across*(Stars[I].X*Width)+Up*(Stars[I].Y*65.);};
    for(const auto& Edge:Lines)Pipe(EFinish::Brass,Point(Edge.X),Point(Edge.Y),.75);
    for(int I=0;I<Stars.Num();++I)
    {
        const double Size=(I==0 || I==6)?3.1:2.15;
        Shape(Ball,EFinish::Moon,Point(I)+Face*.6,{Size,Size,Size});
    }
    Lettering(Winter?TEXT("ORION"):TEXT("THE BIG DIPPER"),Center-Up*35.+Face*.8,Face.Rotation().Yaw,6.2f,FColor(225,211,169));
}
