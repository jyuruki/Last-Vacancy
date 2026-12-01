#include "MotelRoom.h"
#include "MotelPool.h"


void AMotelRoom::Module(int32 Room)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[Room];
    const uint8 Type=R.Module;
    if(GetInteriorPlan(Room)){BuildInterior(Room);return;}
    const bool Outside=Type==FMotelLayout::Court || Type==FMotelLayout::Pool;
    if(Type!=FMotelLayout::Pool)Box(Outside?F::Coal:F::Dust,{0,0,-12},{1540,1080,24},FRotator::ZeroRotator,true);
    if(!Outside) Box(F::Plaster,{0,0,R.Height+7.},{1540,1080,14},FRotator::ZeroRotator,true);
    FRandomStream Wear(77+Type);
    for(int i=0;i<80;++i)
    {
        FVector P(Wear.FRandRange(-725,725),Wear.FRandRange(-490,490),.38);
        if(Type!=FMotelLayout::Pool)
        {
            Box(Outside?F::Dust:F::TileAlt,P,{Wear.FRandRange(3,20),Wear.FRandRange(.6,2),.2},FRotator(0,Wear.FRandRange(-60,60),0));
            continue;
        }
        const FRotator Rotation(0,Wear.FRandRange(-60,60),0);
        const FVector Size(Wear.FRandRange(3,20),Wear.FRandRange(.6,2),.2);
        {
            const double Z=FMotelPool::WalkingSurface(FVector2D(P));
            const FVector Along=Rotation.RotateVector(FVector(Size.X*ArtScale.X*.5,0,0))/ArtScale;
            const FVector Across=Rotation.RotateVector(FVector(0,Size.Y*ArtScale.Y*.5,0))/ArtScale;
            bool Supported=true;
            for(int A:{-1,1})for(int B:{-1,1})
                Supported&=FMotelPool::WalkingSurface(FVector2D(P+Along*A+Across*B))==Z;
            if(!Supported)continue;
            P.Z=Z+.105;
        }
        Box(Outside?F::Dust:F::TileAlt,P,Size,Rotation);
    }
    if(!Outside)
    {
        for(int x=-650;x<751;x+=185) Box(F::DarkWood,{double(x),0,R.Height-8.},{11,1030,10});
        const int Rows=FMath::Max(2,FMath::CeilToInt(R.Half.Y/455.));
        const int Bays=FMath::Max(2,FMath::CeilToInt(R.Half.X/490.));
        const double Hang=FMath::Min(R.Height-34.,365.);
        const double Corner=FVector(R.Half.X/Bays,R.Half.Y/Rows,Hang-35.).Size();
        // Size both the reach and candlepower for the far corner of each bay.
        // These are the motel's emergency fixtures, live before the breaker is on.
        for(int X=0;X<Bays;++X)for(int Y=0;Y<Rows;++Y){
            const double U=1540.*(X+.5)/Bays-770.,V=1080.*(Y+.5)/Rows-540.;
            Pipe(F::Coal,{U,V,double(R.Height)},{U,V,Hang},3.);
            Box(F::Coal,{U,V,Hang},{115,24,8});
            Box(F::Bulb,{U,V,Hang-5.},{104,13,3});
            const bool Cool=(X+Y)%3==1;
            const FColor Color=Cool?FColor(175,208,219):FColor(255,207,158);
            Lamp({U,V,Hang-24.},Color,float((Cool?.00060:.00076)*Corner*Corner),float(Corner*1.68))->SetMaxDrawDistance(5200.f);
        }
        GridLights.Add(Lamp({0,0,Hang-30.},FColor(247,226,191),0,float(Corner*1.7)));
    }
    if(Type==FMotelLayout::Laundry)
    {
        for(int i=0;i<4;++i)
        {
            const double x=164+i*144;
            Box(F::Cream,{x,384,63},{128,97,126},FRotator::ZeroRotator,true);
            Box(F::Steel,{x,332,64},{122,7,119});
            Shape(Round,F::Coal,{x,327,60},{81,81,8},FRotator(0,0,90));
            Shape(Round,F::Steel,{x,320,60},{72,72,8},FRotator(0,0,90));
            Shape(Round,F::BlueGlass,{x,315,60},{57,57,4},FRotator(0,0,90));
            Shape(Round,F::Coal,{x+41,328,112},{11,11,5},FRotator(0,0,90));
            Box(F::Jade,{x-33,326,111},{32,3,8});
        }
        for(int i=0;i<3;++i)
        {
            const double x=-472+i*108;
            Box(F::Steel,{x,-387,56},{74,70,102},FRotator::ZeroRotator,true);
            Box(F::DarkWood,{x,-387,107},{80,77,7});
            for(int j=0;j<3;++j) Box(j%2?F::Cream:F::Teal,{x,-387,114.+j*7},{47-j*3.,51-j*3.,7});
        }
        for(int y=-425;y<426;y+=85) Box(F::TileAlt,{0,double(y),.6},{1480,2,.3});
        for(int x=-690;x<700;x+=85) Box(F::TileAlt,{double(x),0,.6},{2,1010,.3});
    }
    else if(Type==FMotelLayout::Generator)
    {
        Box(F::Coal,{-334,294,37},{468,173,74},FRotator::ZeroRotator,true);
        Box(F::Petrol,{-333,294,89},{425,129,47});
        for(int i=0;i<5;++i)
        {
            const double x=-501+78*i;
            Shape(Round,F::Steel,{x,294,131},{53,53,69});
            for(int j=0;j<4;++j) Shape(Round,F::Coal,{x,294,112.+13*j},{61,61,5});
            Pipe(F::Rust,{x,294,162},{x,294,190},12);
        }
        Pipe(F::Steel,{-544,294,191},{-139,294,191},26);
        for(int i=0;i<5;++i) Box(F::Brass,{-497.+i*77,192,1},{38,8,.8},FRotator(0,-35,0));
        for(int z=145;z<=270;z+=42)
        {
            Pipe(F::Walnut,{706,-454,double(z)},{706,-120,double(z)},12);
            Pipe(F::Steel,{706,110,double(z)},{706,454,double(z)},15);
        }
        Lamp({-347,246,198},FColor(255,104,52),52,363);
    }
    else if(Type==FMotelLayout::Guest)
    {
        for(const int x:{-406,305})
        {
            if(!CanFurnish(Room,{double(x),326},{114,126}))continue;
            Box(F::DarkWood,{double(x),326,23},{214,239,43},FRotator::ZeroRotator,true);
            Box(F::Cream,{double(x),326,56},{206,234,27},FRotator::ZeroRotator,true);
            Box(F::Maroon,{double(x),292,72},{209,160,10});
            Box(F::Tobacco,{double(x),274,78},{208,21,2});
            Box(F::Walnut,{double(x),448,87},{221,14,110});
            for(int side:{-1,1}) Shape(Ball,F::White,{x+side*50.,396,74},{82,48,18});
        }
        if(!CanFurnish(Room,{-461,-410},{81,32}))return;
        Box(F::Walnut,{-461,-410,41},{158,56,80},FRotator::ZeroRotator,true);
        Box(F::DarkWood,{-460,-413,121},{99,54,80},FRotator::ZeroRotator,true);
        Box(F::Steel,{-473,-382,122},{68,3,53});
        Box(F::BlueGlass,{-473,-379,122},{60,3,46});
        for(int i=0;i<2;++i) Shape(Round,F::Brass,{-429,-378,111.+22*i},{9,9,5},FRotator(0,0,90));
        for(int i=0;i<2;++i) Pipe(F::Steel,{-456,-415,161},{-456.+(i?44:-44),-415,205},2);
        Box(F::Leather,{0,15,1},{930,270,.7});
    }
    else if(Type==FMotelLayout::Court)
    {
        Box(F::BlueGlass,{0,0,633},{1540,1080,8});
        for(int n=0;n<58;++n) Shape(Ball,F::Moon,{Wear.FRandRange(-731,731),Wear.FRandRange(-510,510),620},{2,2,2});
        Shape(Ball,F::Moon,{-500,331,560},{42,42,42});
        for(int row=0;row<4;++row)
        {
            const double x=-650+110*row;
            Box(F::Tile,{x,320,.9},{6,290,.65},FRotator(0,-12,0));
        }
        for(const int side:{-1,1})
        {
            Pipe(F::Coal,{side*610.,side*356.,0},{side*610.,side*356.,292},10);
            Pipe(F::Steel,{side*610.,side*356.,290},{side*557.,side*336.,290},8);
            Box(F::Brass,{side*549.,side*333.,287},{39,32,7});
            Box(F::Bulb,{side*549.,side*333.,282},{32,24,4});
            Lamp({side*529.,side*316.,258},FColor(250,177,107),172,685,true);
        }
        Lamp({72,-70,321},FColor(149,191,226),252,1220);
        Lamp({397,-252,191},FColor(247,181,117),68,620);
        Lamp({-318,234,222},FColor(140,186,217),92,785);
        BuildRaisedWalk(Room);
    }
    else if(Type==FMotelLayout::Workshop)
    {
        Box(F::Coal,{-371,-375,39},{394,99,78},FRotator::ZeroRotator,true);
        Box(F::Oak,{-371,-375,82},{410,110,9});
        Box(F::Walnut,{-371,-475,168},{385,11,134});
        for(int n=0;n<12;++n)
        {
            const double x=-540+n*29;
            Pipe(n%2?F::Steel:F::Brass,{x,-463,173},{x+(n%3)*4,-463,129.+n%4*7},4);
            Shape(Round,F::Steel,{x,-461,180},{12,12,4},FRotator(0,0,90));
        }
        for(int n=0;n<4;++n)
        {
            const double x=-594+n*90;
            Shape(Round,n%2?F::Rust:F::Petrol,{x,381,50},{66,66,100},FRotator::ZeroRotator,true);
            for(int z:{8,29,73,98}) Shape(Round,F::Steel,{x,381,double(z)},{68,68,4});
        }
        for(int i=0;i<7;++i) Box(F::Brass,{-501.+i*125,-206,1},{61,9,.8},FRotator(0,-18,0));
    }
    else ExtraRoom(Room);
}
