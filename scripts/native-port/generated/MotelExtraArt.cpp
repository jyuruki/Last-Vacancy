#include "MotelRoom.h"
#include "MotelPool.h"

void AMotelRoom::ExtraRoom(int Index)
{
    using F=EFinish;const auto& R=Layout.Rooms[Index];
    const auto Cabinet=[&](F Color,FVector At,FVector D,bool Solid=false)
        {Box(Color,At,D,FRotator::ZeroRotator,Solid);};
    if(R.Module==FMotelLayout::Diner)
    {
        for(int x=-680;x<=685;x+=95)for(int y=-470;y<=470;y+=95)
            Cabinet(((x+680)/95+(y+470)/95)%2?F::TileAlt:F::Dust,{double(x),double(y),.31},{93,93,.55});
        for(int x:{-462,-244,240,465})
        {
            Cabinet(F::Petrol,{double(x),347,33},{134,66,63},true);
            Cabinet(F::Rust,{double(x),350,67},{136,66,13});
            Cabinet(F::Leather,{double(x),382,88},{135,13,46});
            Pipe(F::Brass,{double(x),260,0},{double(x),260,78},9);
            Cabinet(F::Cream,{double(x),260,80},{97,52,7},true);
            for(int t:{-18,18})Shape(Round,F::White,{double(x+t),266,88},{8,8,12});
        }
        Cabinet(F::Walnut,{-422,-400,48},{452,82,92},true);
        Cabinet(F::Cream,{-422,-398,98},{462,100,10});
        for(int x:{-558,-430,-302})
        {
            Pipe(F::Steel,{double(x),-273,0},{double(x),-273,48},9);
            Shape(Round,F::Leather,{double(x),-273,53},{46,46,10},FRotator::ZeroRotator,true);
        }
        Cabinet(F::Steel,{-492,-411,116},{75,32,29});
        Shape(Round,F::Walnut,{-489,-411,139},{19,19,23});
        // The pastry case, chrome drip urns and hanging menu belong to the counter.
        for(int x:{-606,-532})
        {
            Shape(Round,F::Steel,{double(x),-443,130},{25,25,48});
            Shape(Ball,F::Coal,{double(x),-443,155},{25,25,8});
            Cabinet(F::Brass,{double(x),-429,122},{5,14,5});
        }
        Cabinet(F::Petrol,{-323,-397,105},{127,57,9});
        Cabinet(F::Cream,{-323,-397,149},{128,58,5});
        for(int x:{-383,-263})for(int y:{-423,-371})
            Pipe(F::Steel,{double(x),double(y),107},{double(x),double(y),149},3);
        for(int x:{-357,-293})
        {
            Shape(Round,F::White,{double(x),-395,112},{38,38,3});
            Shape(Round,F::Tobacco,{double(x),-395,118},{32,32,10});
            Shape(Ball,F::Cream,{double(x),-395,124},{29,29,7});
        }
        Cabinet(F::Maroon,{-428,-405,258},{241,9,63});
        Cabinet(F::Brass,{-428,-399,285},{241,3,4});
        Cabinet(F::Brass,{-428,-399,230},{241,3,4});
        Lettering(TEXT("COFFEE   &   PIE"),{-428,-398,258},90,20,FColor(255,226,166));
        for(int x:{-530,-326})Pipe(F::Steel,{double(x),-404,289},{double(x),-404,double(R.Height-3)},3);
        Lamp({-418,-339,185},FColor(253,193,121),75,405);
        Lamp({-442,-265,210},FColor(254,150,88),54,490);
    }
    else if(R.Module==FMotelLayout::IceHouse)
    {
        for(int n=0;n<3;++n)
        {
            const double x=-486+n*127;
            if(!CanFurnish(Index,{x,378},{55,60}))continue;
            Cabinet(F::Steel,{x,387,86},{106,98,169},true);
            Cabinet(F::BlueGlass,{x,336,95},{91,6,132});
            for(int j=0;j<3;++j)Cabinet(F::Moon,{x,332,59.+j*32},{62,2,3});
            Cabinet(F::Brass,{x+38,328,97},{3,7,37});
        }
        for(int n=0;n<4;++n)
        {
            const double x=256+77*n;
            if(!CanFurnish(Index,{x,380},{33,33}))continue;
            Shape(Round,F::Jade,{x,380,60},{64,64,120},FRotator::ZeroRotator,true);
            Shape(Ball,F::Steel,{x,380,120},{65,65,24});
            Pipe(F::Steel,{x,380,132},{x,380,217},7);
        }
        Pipe(F::Steel,{232,380,217},{533,380,217},10);
        Lamp({-300,246,149},FColor(104,196,239),62,449);
    }
    else if(R.Module==FMotelLayout::Pool)
    {
        // Four deck strips leave a real sunken, walkable basin in the northeast corner.
        auto Deck=[&](double X0,double X1,double Y0,double Y1)
        {Cabinet(F::Tile,{(X0+X1)*.5,(Y0+Y1)*.5,-10},{X1-X0,Y1-Y0,20},true);};
        using Pool=FMotelPool;
        constexpr double W=Pool::West,E=Pool::East,S=Pool::South,N=Pool::North;
        Deck(-770,770,-540,S);Deck(-770,770,N,540);Deck(-770,W,S,N);Deck(E,770,S,N);
        Cabinet(F::Teal,{(W+E)*.5,(S+N)*.5,Pool::Bottom-6.},{E-W,N-S,12},true);
        // Each trim face ends at the edge of the adjacent one. Both trim layers
        // stop at the stair opening, so a capsule can leave or enter the flight.
        for(double Y:{S,N})
        {
            Cabinet(F::Cream,{(W+E)*.5,Y,Pool::Bottom*.5},{E-W+8.,8.,-Pool::Bottom},true);
            Cabinet(F::White,{(W+E)*.5,Y,1.},{E-W+16.,16.,2.});
        }
        for(double X:{W,E})
        {
            const double LinerEnd=X==W?Pool::StairsY:N-4.;
            const double CapEnd=X==W?Pool::StairsY:N-8.;
            Cabinet(F::Cream,{X,(S+4.+LinerEnd)*.5,Pool::Bottom*.5},{8.,LinerEnd-S-4.,-Pool::Bottom},true);
            Cabinet(F::White,{X,(S+8.+CapEnd)*.5,1.},{16.,CapEnd-S-8.,2.});
        }
        for(int i=0;i<Pool::Treads;++i)
        {
            const double Top=Pool::TreadHeight(i);
            Cabinet(F::Jade,{W+(i+.5)*Pool::StairRun,Pool::LaneY,(Top+Pool::Bottom)*.5},
                {Pool::StairRun,N-Pool::StairsY,Top-Pool::Bottom},true);
        }
        for(int y:{240,340,440})Cabinet(F::Petrol,{451.,double(y),Pool::Bottom+.10},{306.,6.,.20});
        // Pipe dimensions need to follow both ends after a generated terrace
        // stretches. Keep each handhold continuous and anchor both of its feet.
        const auto Tube=[&](FVector A,FVector B)
        {
            const FVector Line=(B-A)*ArtScale;
            Shape(Round,F::Steel,(A+B)*.5,FVector(5.,5.,Line.Size())/ArtScale,
                FRotationMatrix::MakeFromZ(Line.GetSafeNormal()).Rotator());
        };
        for(double X:{246.,525.})
        {
            const FVector Outer(X,182.,0.),Inner(X,224.,Pool::Bottom);
            const FVector A(X,182.,57.),B(X,224.,57.);
            Tube(Outer,A);Tube(A,B);Tube(B,Inner);
            for(FVector Foot:{Outer,Inner})Shape(Round,F::Steel,Foot+FVector(0,0,.8),FVector(12.,12.,1.6)/ArtScale);
        }
        for(int x:{-493,-319})
        {
            if(!CanFurnish(Index,{double(x),347},{42,76}))continue;
            Cabinet(F::Walnut,{double(x),347,18},{78,145,26},true);
            Cabinet(F::Cream,{double(x),331,33},{74,119,7});Box(F::Jade,{double(x),398,49},{75,49,8},FRotator(0,0,-30));
        }
        for(int s:{-1,1})
        {
            Pipe(F::Steel,{s*554.,-340,0},{s*554.,-340,348},7);
            Cabinet(F::Moon,{s*554.,-340,347},{37,32,8});
            Lamp({s*530.,-310,281},FColor(157,205,217),160,740);
        }
        Lamp({404,294,139},FColor(120,210,194),65,530);
    }
    else if(R.Module==FMotelLayout::Arcade)
    {
        ArcadeBank(Index);
        for(int x:{-390,285})
        {
            if(!CanFurnish(Index,{double(x),-383},{50,82}))continue;
            Cabinet(F::Walnut,{double(x),-383,64},{92,154,41},true);
            Cabinet(F::BlueGlass,{double(x),-381,88},{82,147,5});
            Cabinet(F::Petrol,{double(x),-450,118},{91,17,72});
            Cabinet(F::Moon,{double(x),-439,124},{69,2,4});
            for(int sx:{-1,1})for(int sy:{-1,1})Pipe(F::Steel,{x+sx*41.,-383.+sy*67,0},{x+sx*41.,-383.+sy*67,49},5);
        }
        Lamp({-298,289,151},FColor(119,200,212),63,412);
    }
    else if(R.Module==FMotelLayout::Linen || R.Module==FMotelLayout::Store)
    {
        // Place room-specific equipment in the floor, retaining a capsule aisle
        // around it and a clear approach from every paid door and hostile mouth.
        const bool Linen=R.Module==FMotelLayout::Linen;
        FRandomStream Stock(HashCombineFast(uint32(LayoutSeed),uint32(Index*547+R.Module)));
        const int Hand=Stock.RandRange(0,1)?1:-1,End=Stock.RandRange(0,1)?1:-1;
        TArray<FBox2D,TInlineAllocator<3>> Occupied;
        const FVector2D Scale(ArtScale);
        const auto Place=[&](FVector2D Half,TConstArrayView<FVector2D> Spots,FVector2D& Chosen)
        {
            for(FVector2D Candidate:Spots)
            {
                Candidate*=FVector2D(Hand,End);
                const FBox2D Item((Candidate-Half)*Scale,(Candidate+Half)*Scale);
                if(Item.ExpandBy(57.).IsInsideOrOn(FVector2D::ZeroVector) || !CanFurnish(Index,Candidate,Half))continue;
                if(Occupied.ContainsByPredicate([&](const FBox2D& Prior){return Prior.ExpandBy(93.).Intersect(Item);}))continue;
                if(R.BaySide!=INDEX_NONE)
                {
                    const FVector Wall=Layout.WallPoint(Index,R.BaySide,R.BayOffset)-R.Center;
                    const FVector In=Wall-FMotelLayout::Normal(R.BaySide)*155.;
                    FBox2D Access(ForceInit);Access+=FVector2D(Wall);Access+=FVector2D(In);
                    if(Item.ExpandBy(53.).Intersect(Access))continue;
                }
                Chosen=Candidate;Occupied.Add(Item);return true;
            }
            return false;
        };
        if(Linen)
        {
            // A forward sorting aisle runs between staggered steel racks. One
            // presents hanging linen; the other carries folded bedding and baskets.
            const FVector2D RackSpots[]={{-291,-59},{-330,147},{-396,-205},{-435,198},{-476,0},
                {-225,-265},{-207,275},{301,-208},{392,196},{431,0},{165,-303},{156,313}};
            const FVector2D ReturnSpots[]={{301,179},{352,75},{412,219},{399,-177},{468,0},
                {234,-268},{-276,212},{-343,-137},{-458,0}};
            for(int Rack=0;Rack<2;++Rack)
            {
                FVector2D Site;
                if(!Place({64,142},Rack==0?MakeArrayView(RackSpots):MakeArrayView(ReturnSpots),Site))continue;
                const double X=Site.X,Y=Site.Y;
                Cabinet(F::Petrol,{X,Y,40},{117,275,77},true);
                for(int Side:{-1,1})
                {
                    Cabinet(F::Steel,{X+Side*60,Y,10},{6,280,9});
                    for(int T:{-1,1})Cabinet(F::Steel,{X+Side*60,Y+T*136,99},{5,6,195},true);
                }
                if(!Rack)
                {
                    Cabinet(F::Steel,{X,Y,193},{125,281,5});
                    Pipe(F::Brass,{X,Y-132,184},{X,Y+132,184},6);
                    for(int n=0;n<8;++n)
                    {
                        const double V=Y-111.+n*31.;
                        const double H=Stock.RandRange(91,108);
                        Cabinet(n%3?F::Cream:F::Jade,{X,V,181.-H*.5},{83,17,H});
                        Cabinet(n%3?F::Dust:F::Petrol,{X-38,V,181.-H+8.},{4,18,6});
                    }
                    LandmarkViews.Add(Index,TPair<FVector,FVector>(R.Center,R.Center+FVector(X*Scale.X,Y*Scale.Y,107)));
                }
                else for(int Tier=0;Tier<3;++Tier)
                {
                    const double H=86.+Tier*47.;
                    Cabinet(F::Steel,{X,Y,H},{125,279,5});
                    for(int Stack=0;Stack<3;++Stack)for(int Fold=0;Fold<3;++Fold)
                        Cabinet(Stack%2?F::Jade:F::Cream,{X,Y-89.+Stack*90,H+6+Fold*7.},{99.-Fold*4.,68.-Fold*2.,6});
                }
            }
            const FVector2D Bins[]={{237,-360},{-247,365},{535,-280},{-530,280},{320,368}};
            FVector2D Bin;
            if(Place({66,51},Bins,Bin))
            {
                const double X=Bin.X,Y=Bin.Y;
                for(int A:{-1,1})for(int B:{-1,1})
                    Shape(Round,F::Coal,{X+A*49,Y+B*34,9},{14,14,7},FRotator(0,0,90));
                Cabinet(F::Steel,{X,Y,21},{127,95,8},true);
                Cabinet(F::Dust,{X,Y,53},{117,87,57},true);
                Cabinet(F::Steel,{X,Y,82},{127,96,6});
                for(int n=0;n<3;++n)Shape(Ball,F::Cream,{X-29.+29*n,Y+(n%2?15.:-10.),84.},{49,54,31});
            }
            Lamp({0,0,193},FColor(178,212,200),40,380);
        }
        else
        {
            // A banded pallet of freight splits the loading floor; both lanes
            // return to the scale. Its location follows the usable gate frontages.
            const FVector2D Pallets[]={{249,44},{-268,75},{112,-272},{-104,266},{349,-171},
                {-350,183},{369,172},{-375,-181},{126,294},{-150,-294},{421,0},{-421,0}};
            FVector2D Site;
            if(Place({116,98},Pallets,Site))
            {
                const double X=Site.X,Y=Site.Y;
                for(int n:{-1,0,1})Cabinet(F::Walnut,{X+n*84.,Y,7},{28,193,14},true);
                Cabinet(F::DarkWood,{X,Y,17},{226,194,9},true);
                for(int n=-2;n<=2;++n)Cabinet(F::Oak,{X+n*43.,Y,23},{36,192,6});
                Cabinet(F::Tobacco,{X,Y,74},{205,165,95},true);
                for(int A:{-1,1})
                {
                    Cabinet(F::Walnut,{X+A*85.,Y,75},{13,169,97});
                    Cabinet(F::Steel,{X+A*55.,Y,77},{6,171,103});
                    Cabinet(F::DarkWood,{X,Y+A*76.,125},{207,12,8});
                }
                Cabinet(F::Oak,{X-27.,Y+12.,156},{113,110,57},true);
                for(int A:{-1,1})Cabinet(F::Leather,{X-27.+A*31.,Y+12.,157},{5,114,62});
                for(int Lane:{-1,1})for(int Mark=-2;Mark<=2;++Mark)
                    Cabinet(F::Tobacco,{X+Lane*144.,Y+Mark*56.,.59},{6,33,.6});
                LandmarkViews.Add(Index,TPair<FVector,FVector>(R.Center,R.Center+FVector(X*Scale.X,Y*Scale.Y,90)));
            }
            const FVector2D Scales[]={{-350,305},{-355,-310},{389,326},{-470,63},{462,-158}};
            FVector2D SiteScale;
            if(Place({82,73},Scales,SiteScale))
            {
                const double X=SiteScale.X,Y=SiteScale.Y;
                Cabinet(F::Coal,{X,Y,5},{158,138,10},true);
                Cabinet(F::Steel,{X,Y,12},{150,132,4});
                Cabinet(F::Petrol,{X,Y+65,54},{13,11,103},true);
                Shape(Round,F::Steel,{X,Y+63,112},{52,52,10},FRotator(0,0,90));
                Shape(Round,F::Cream,{X,Y+57,112},{45,45,3},FRotator(0,0,90));
                Pipe(F::Maroon,{X,Y+54,111},{X+12,Y+54,124},2);
            }
            Lamp({211,-176,225},FColor(247,173,96),66,445);
        }
    }
}
