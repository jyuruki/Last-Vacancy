#include "MotelRoom.h"

void AMotelRoom::FurnishBay(int32 Index)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[Index];
    const bool AlongX=R.BaySide<2;
    const FVector N=FMotelLayout::Normal(R.BaySide),T=FMotelLayout::Tangent(R.BaySide);
    const FVector Base=Layout.WallPoint(Index,R.BaySide,R.BayOffset);
    const double L=R.BayDepth,W=R.BayHalf;
    const auto Point=[&](double D,double A,double H){return Base+N*D+T*A+FVector(0,0,H);};
    const auto Part=[&](F Finish,double Depth,double Along,double High,double Length,double Width,double Height,bool Solid=false)
    {
        Box(Finish,Point(Depth,Along,High),AlongX?FVector(Length,Width,Height):FVector(Width,Length,Height),FRotator::ZeroRotator,Solid);
    };
    FRandomStream Dress(HashCombineFast(uint32(LayoutSeed),uint32(Index*919+R.Module*13)));
    const int Style=Dress.RandRange(0,4);
    FColor Light(255,190,119);
    if(Style==0)
    {
        Part(F::Walnut,L-57,0,8,95,2*W-38,16,true);
        Part(F::Leather,L-40,-W*.44,29,56,W*.66,26,true);
        Part(F::Teal,L-19,-W*.44,55,14,W*.66,43,true);
        Part(F::Oak,L-45,W*.57,36,34,45,7);
        Part(F::Coal,L-44,W*.57,18,7,7,37);
    }
    else if(Style==1)
    {
        // Twin pressure vessels and exposed feed pipes make a small boiler room.
        for(int Sign:{-1,1})
        {
            const double A=W*Sign*.48;
            Shape(Round,F::Petrol,Point(L-52,A,62),FVector(58,58,117),FRotator::ZeroRotator,true);
            Shape(Ball,F::Steel,Point(L-52,A,119),FVector(56,56,20));
            for(int H:{28,91})Shape(Round,F::Brass,Point(L-52,A,H),FVector(60,60,4));
            Shape(Round,F::Rust,Point(L-52,A,167),FVector(10,10,91));
            Pipe(F::Steel,Point(L-52,A,210),Point(L-15,A,210),9);
            Part(F::Cream,L-82,A,86,6,14,14);
            Part(F::Coal,L-86,A,86,2,2,7);
        }
        Light=FColor(247,157,94);
    }
    else if(Style==2)
    {
        // One end holds the linen rack. A half partition makes a sheltered pocket beside it.
        const double A=-W*.38;
        Part(F::Petrol,L-56,W*.18,82,89,7,164,true);
        for(int H:{19,73,127,182})
        {
            Part(F::Steel,L-43,A,H,53,W*.85,4,true);
            if(H==182)continue;
            for(int Stack=0;Stack<3;++Stack)
                for(int Fold=0;Fold<Dress.RandRange(2,4);++Fold)
                    Part(Fold%2?F::Cream:F::Dust,L-45,A+(Stack-1)*W*.244,H+5+Fold*6,36,W*.213,5);
        }
        for(int Sign:{-1,1})Part(F::Steel,L-66,A+Sign*W*.404,100,5,4,195);
        Light=FColor(169,218,215);
    }
    else if(Style==3)
    {
        for(int Sign:{-1,1})
        {
            const double A=Sign*W*.46;
            Part(F::Walnut,L-27,A,106,34,68,179,true);
            Part(F::Petrol,L-46,A,116,7,49,107);
            Part(F::Dust,L-51,A,126,4,24,35);
            for(int Row=0;Row<3;++Row)for(int Key=0;Key<3;++Key)
                Part(F::Coal,L-54,A+(Key-1)*5,117+Row*6,3,3,3);
            Part(F::Coal,L-56,A-18,119,7,7,35);
            Part(F::Coal,L-58,A-16,137,10,12,9);Part(F::Coal,L-58,A-16,102,10,12,9);
            Part(F::Bulb,L-46,A,174,4,42,10);
        }
    }
    else
    {
        for(int Row=0;Row<2;++Row)for(int Stack=0;Stack<3;++Stack)
        {
            const double A=(Stack-1)*W*.54+(Row?4:0);
            const double H=18.+Row*32.;
            const double Width=Dress.RandRange(51,72),Depth=Dress.RandRange(40,53);
            Part((Row+Stack)%2?F::Tobacco:F::Maroon,L-44,A,H,Depth,Width,32,true);
            for(int Sign:{-1,1})Part(F::Leather,L-44,A+Width*.29*Sign,H,Depth+1,5,32.8);
            Part(F::Brass,L-45-Depth*.5,A,H,3,15,4);
        }
    }
    Lamp(Point(L*.65,0,187),Light,48,385);
}
