#pragma once
#include "MotelCity.h"

// Centimetres in the sales hall frame. Positive Y faces its display windows.
// The same plan drives both mesh tiers, collision, entrance pins and lighting.
struct FShopFootprint
{
    FMotelCityLot Hall;
    FVector X,Y;
    double Left,Right,Back,Join,DoorY,SideX,ReturnX;
    int Hand;
    bool Through,Both;
    FVector At(double A,double B,double H=0.)const{return Hall.Center+X*A+Y*B+FVector(0,0,H);}
    double Front()const{return Hall.Depth*.5-106.;}
    double Half()const{return Hall.Width*.5-34.;}
    explicit FShopFootprint(const FMotelCityLot& Lot):Hall(Lot)
    {
        FRandomStream R(Lot.Seed^0x738b4759);
        Hand=R.RandHelper(2)?1:-1;
        Both=Lot.Shape==2;
        Through=Lot.Shape==3;
        const double D=FMath::Min(Lot.Depth-1020.,double(R.RandRange(470,835)));
        const double W=Lot.Width*.5-34.;
        const double Court=Through?FMath::Min(Lot.Width-805.,double(R.RandRange(404,645))):0.;
        Y=Lot.Shape==4?-Lot.Front:Lot.Front;
        X=FVector::UpVector.Cross(Y);
        Hall.Width-=Court;Hall.Depth-=D;
        Hall.Front=Y;Hall.Center+=Y*(D*.5)-X*(Hand*Court*.5);
        Join=-Hall.Depth*.5+44.;Back=Join-D;
        DoorY=Join-D*.46;
        const double Neck=FMath::Min(W-196.,double(R.RandRange(168,313)));
        Left=Hand<0 || Both?-Neck:-W;
        Right=Hand>0 || Both?Neck:W;
        if(Through){Left=-W+Hand*Court*.5;Right=W+Hand*Court*.5;}
        SideX=Through?Hand*(Half()+Court*.5):Hand>0?Right:Left;
        ReturnX=Hand*FMath::Min(Half()*.65,290.);
    }
    FVector SideDoor()const{return At(SideX,Through?Join:DoorY);}
    void Doors(TArray<TPair<FVector,FVector>>& Out)const
    {
        Out.Emplace(At(0,Front()),Y);
        Out.Emplace(SideDoor(),Through?Y:X*Hand);
        if(Both)Out.Emplace(At(-SideX,DoorY),-X*Hand);
        if(Through)Out.Emplace(At(ReturnX,Back),-Y);
    }
};
void DrawCourtyardShop(FCityMesh& Mesh,const FMotelCityLot& Lot);

