#include "MotelRoom.h"
void AMotelRoom::Shell()
{
    using F = EFinish;
    // A single collision surface underneath all tile, rug, and trim detail.
    Box(F::DarkWood, FVector(0,0,-11), FVector(1544,1084,22), FRotator::ZeroRotator, true);
    Box(F::Plaster, FVector(0,0,357), FVector(1530,1070,14), FRotator::ZeroRotator, true);
    SectionWalls(0,true);
}

void AMotelRoom::FloorAndCeiling()
{
    using F = EFinish;
    FRandomStream Wear(244);
    // Quiet checkerboard with a wide woven runner and a repeating stepped diamond border.
    for (int x=0;x<25;++x)
        for (int y=0;y<18;++y)
            Box((x+y)%2==0?F::Tile:F::TileAlt,FVector(-720+x*60,-510+y*60,.1),FVector(59.1,59.1,.25));
    Box(F::Maroon,FVector(0,0,.45),FVector(1276,307,.55));
    Box(F::Rust,FVector(0,0,.9),FVector(1269,299,.4));
    Box(F::Leather,FVector(0,0,1.25),FVector(1258,284,.35));
    for (const int Side : {-1,1})
    {
        for (const float Edge : {115.f,134.f})
            Box(F::Tobacco,FVector(0,Side*Edge,1.6),FVector(1250,2,.25));
        for (int x=-611;x<=611;x+=30)
            Box(F::Oak,FVector(x,125*Side,1.7),FVector(8,8,.25),FRotator(0,45,0));
    }
    for (int x=-570;x<=570;x+=95)
        for (int y=-72;y<=72;y+=72)
        {
            Box(F::Maroon,FVector(x,y,1.55),FVector(19,19,.15),FRotator(0,45,0));
            Box(F::Tobacco,FVector(x,y,1.76),FVector(7,7,.15),FRotator(0,45,0));
        }
    // Speckled wear on the fabric and exposed floor near the entrance.
    for (int n=0;n<130;++n)
    {
        const float x=Wear.FRandRange(-708.f,710.f), y=Wear.FRandRange(-492.f,492.f);
        const bool InRug=FMath::Abs(x)<625 && FMath::Abs(y)<140;
        Box(InRug?F::Leather:F::Dust,FVector(x,y,InRug?1.9f:.31f),
            FVector(Wear.FRandRange(2,11),Wear.FRandRange(.4f,1.6f),.1),FRotator(0,Wear.FRandRange(-30,30),0));
    }
    for (int x=-690;x<=700;x+=120)
        Box(F::Dust,FVector(x,0,349),FVector(2,1040,2));
    for(int y=-480;y<=480;y+=120)
        Box(F::Dust,FVector(0,y,349),FVector(1500,2,2));
    for (int x=-480;x<=480;x+=480)
    {
        Box(F::Walnut,FVector(x,0,338),FVector(17,1040,22));
        Box(F::Steel,FVector(x-8,0,350),FVector(24,1040,3));
    }
}

void AMotelRoom::RearWall()
{
    using F = EFinish;
    // The arrival view: a backlit mid-century enamel sign between two boarded windows.
    Box(F::DarkWood,{740,0,208},{16,406,215});
    Box(F::Brass,{730,0,208},{7,394,203});
    Box(F::Petrol,{725,0,208},{6,385,194});
    for (const int Sign : {-1,1})
    {
        Box(F::Jade,{720,Sign*182.0,208},{2,2,180});
        Box(F::Jade,{720,0,208+Sign*90.0},{2,363,2});
    }
    // A rising sun in a geometric horizon motif.
    Shape(Round,F::Tobacco,{719,0,264},{48,48,2},FRotator(90,0,0));
    for (int i=0;i<6;++i)
    {
        const float z=245+4*i;
        Box(F::Petrol,{716,0,z},{2,51,1.5});
    }
    for (const int Side : {-1,1})
        for(int n=0;n<3;++n)
            Box(F::Brass,{717,Side*(66.0+8*n),258.0+5*n},{2,69.0-13*n,1.5});
    Lettering(TEXT("S U N D O W N"),{716,0,215},180,47,FColor(255,220,159));
    Lettering(TEXT("M O T O R   L O D G E"),{716,0,175},180,20,FColor(179,216,185));
    Lettering(TEXT("ROUTE  17      /      EST. 1961"),{716,0,140},180,10,FColor(219,185,131));
    // Both sash openings now lead into dark, physical arrival vestibules.
    for (int Side : {-1,1})
    {
        const double Y=Side<0?-359.:364.;
        for(int Edge:{-1,1})Box(F::Walnut,{741,Y+Edge*85.,133},{13,8,187});
        Box(F::Walnut,{741,Y,226},{13,177,12});
    }
}

void AMotelRoom::Reception()
{
    using F = EFinish;
    // Desk and key wall on the north side. Keep the rug and its approaches clear.
    Box(F::DarkWood,{322,340,45},{383,85,90},FRotator::ZeroRotator,true);
    Box(F::Walnut,{322,294,53},{371,8,67});
    for (int x=145;x<505;x+=15)
        Box(F::Oak,{double(x),288,54},{4,5,58});
    Box(F::Cream,{322,337,95},{401,105,9},FRotator::ZeroRotator,true);
    Box(F::Brass,{322,283,94},{399,3,5});
    Box(F::Petrol,{322,281,65},{121,3,27});
    // Bell, register with individual sheets, pencil, and a lamp.
    Shape(Round,F::Coal,{220,315,102},{19,19,4});
    Shape(Ball,F::Brass,{220,315,105},{17,17,10});
    Pipe(F::Brass,{220,315,108},{220,315,112},2.5f);
    Shape(Ball,F::Brass,{220,315,113},{5,5,3});
    Box(F::Maroon,{311,314,100.7},{48,29,3},FRotator(0,6,0));
    Box(F::Cream,{311,314,102.7},{45,26,1.6},FRotator(0,6,0));
    for(int n=0;n<5;++n)
        Box(F::Dust,{311.0,305.0+4*n,103.7},{37,0.5,.2},FRotator(0,6,0));
    Pipe(F::Tobacco,{327,300,105},{337,311,105},1.0f);
    Shape(Round,F::Brass,{463,350,102},{27,27,4});
    Pipe(F::Brass,{463,350,102},{463,350,138},4);
    Shape(Round,F::Petrol,{463,350,143},{36,36,18});
    Shape(Round,F::Bulb,{463,350,134},{32,32,1});
    Lamp({453,334,130},FColor(255,167,101),43,285);

    Box(F::DarkWood,{316,507,202},{286,13,151});
    Box(F::Walnut,{316,499,202},{276,5,140});
    Lettering(TEXT("GUEST  KEYS"),{316,494,256},-90,16,FColor(244,220,177));
    for(int Row=0;Row<2;++Row)
        for(int Col=0;Col<7;++Col)
        {
            const float x=210.f+Col*35, z=220.f-Row*45;
            Box(F::DarkWood,{x,494,z},{29,5,34});
            Box(F::Oak,{x,490,z-15},{31,9,4});
            if ((Col+2*Row)%4!=1)
            {
                Pipe(F::Brass,{x,487,z+7},{x,487,z-4},1.9f);
                Box(Col%2?F::Rust:F::Jade,{x,485,z-7},{6.5,3,10},FRotator(0,0,5));
            }
        }
    // Wall clock with a separate minute hand, hour hand and brass pin.
    Shape(Round,F::DarkWood,{-64,505,235},{64,64,9},FRotator(0,0,90));
    Shape(Round,F::Cream,{-64,499,235},{57,57,5},FRotator(0,0,90));
    for(int i=0;i<12;++i)
    {
        const float a=2*PI*i/12;
        Box(F::Walnut,{-64+FMath::Sin(a)*23,495,235+FMath::Cos(a)*23},{2,1,4},FRotator(i*30,0,0));
    }
    Pipe(F::DarkWood,{-64,493,235},{-77,493,243},2.8);
    Pipe(F::DarkWood,{-64,493,235},{-58,493,256},1.6);
    Shape(Ball,F::Brass,{-64,492,235},{4,2,4});
}

void AMotelRoom::Lounge()
{
    using F = EFinish;
    // Upholstered vinyl booths, with seams, detached seat cushions and metal feet.
    for (const int x : {-439,231})
    {
        if(!CanFurnish(0,{double(x),-414.},{108.,47.}))continue;
        Box(F::DarkWood,{double(x),-414,22},{206,64,18},FRotator::ZeroRotator,true);
        Box(F::Petrol,{double(x),-447,62},{196,15,60},FRotator(-1,0,0),true);
        for (const int End : {-1,1})
        {
            Box(F::Jade,{double(x+End*100),-408,49},{14,76,37},FRotator::ZeroRotator,true);
            for(const int y : {-438,-382})
                Pipe(F::Steel,{double(x+End*90),double(y),1},{double(x+End*90),double(y),19},5);
        }
        for(int p=-1;p<=1;++p)
        {
            Box(F::Teal,{double(x+p*61),-405,37},{60,65,18},FRotator::ZeroRotator,true);
            Box(F::Jade,{double(x+p*61),-436,69},{59,12,47});
            Box(F::Teal,{double(x+p*61),-428.9,54},{58,1.5,2});
            for(const int End : {-1,1})
                Shape(Ball,F::Petrol,{double(x+p*61+End*15),-429,69},{3,2,3});
        }
    }
    // Low coffee table with bent legs, a cup and a folded road map.
    if(CanFurnish(0,{207.,-323.},{62.,34.}))
    {
        Box(F::Oak,{207,-323,41},{112,56,6},FRotator(0,5,0),true);
        for(const int x : {166,247})
            for(const int y : {-343,-303})
                Pipe(F::Coal,{double(x),double(y),1},{double(x),double(y),39},4);
        Box(F::Cream,{199,-318,45.3},{28,22,1.5},FRotator(0,16,0));
        Box(F::Jade,{196,-321,46.3},{13,4,.3},FRotator(0,16,0));
        Shape(Round,F::Cream,{242,-326,49},{9,9,10});
        Shape(Round,F::DarkWood,{242,-326,54.4},{7,7,.5});
    }
    // Framed travel print: a warm sun, layered mesas and tiny road cut into the foreground.
    Box(F::DarkWood,{245,-506,210},{233,12,150});
    Box(F::Cream,{245,-498,210},{221,4,138});
    Box(F::Tobacco,{245,-494,224},{201,3,91});
    Shape(Round,F::Cream,{287,-491,245},{28,28,2},FRotator(0,0,90));
    for(int n=0;n<7;++n)
        Box(F::Rust,{double(163+n*24),-489,200.0+n%3*4},{32,2,28.0+n%3*8});
    Box(F::Maroon,{245,-486,184},{199,2,10});
    Lettering(TEXT("MESA COUNTY"),{245,-491,159},90,20,FColor(71,58,48));

    // Left wall's large storm shutters with distinct horizontal slats and two crooked boards.
    Box(F::Walnut,{-425,-509,204},{328,13,151});
    Box(F::BlueGlass,{-425,-500,204},{314,4,137});
    for(int n=0;n<12;++n)
        Box(n%3?F::Petrol:F::Teal,{-425,-495,144.0+n*10.6},{308,7,6},FRotator(0,0,-9));
    for(const int p : {-1,1})
        Box(F::Oak,{-425.0+p*78,-487,205},{22,8,151},FRotator(p*12,0,0));

    // A tipped lounge chair, a battered case and guest papers break up the once-tidy reception.
    if(CanFurnish(0,{554.,-425.},{48.,48.}))
    {
        const FVector Chair(554,-425,48);
        const FRotator Tipped(8,28,-74);
        const auto ChairPart = [&](FVector Local, FVector Size, F Finish)
        {
            Box(Finish,Chair+Tipped.RotateVector(Local),Size,Tipped);
        };
        ChairPart({0,0,0},{48,49,8},F::Walnut);
        ChairPart({0,-22,24},{48,7,48},F::Teal);
        for(int sx : {-1,1})
            for(int sy : {-1,1})
                ChairPart({19.5*sx,19.5*sy,-22},{4,4,42},F::DarkWood);
        // A single simple blocker fits the seat without blocking the open center lane.
        Box(F::DarkWood,Chair,{39,39,5},Tipped,true);
    }
    if(CanFurnish(0,{-182.,-428.},{40.,29.}))
    {
        Box(F::Maroon,{-182,-428,24},{69,40,46},FRotator(0,-16,0),true);
        Box(F::Leather,{-182,-428,49},{68,39,5},FRotator(0,-16,0));
        for(const int s : {-1,1})
            Box(F::Tobacco,{-182.0+s*22,-428.0-s*6,51.4},{4,39,1.2},FRotator(0,-16,0));
    }
    FRandomStream Paper(728);
    for(int n=0;n<10;++n)
    {
        const FVector At(Paper.FRandRange(224,500),Paper.FRandRange(-322,-154),1.9+n*.11);
        const FRotator Spin(0,Paper.FRandRange(-70,70),0);
        Box(n%4?F::Plaster:F::Tobacco,At,{18,25,.4},Spin);
        for(int line=0;line<3;++line)
            Box(F::Dust,At+Spin.RotateVector(FVector(0,-5+line*3,.28)),{11,1,.15},Spin);
    }
    // Hairline plaster cracks travel out of the window corners.
    for(const int side : {-1,1})
    {
        FVector End(-425.0+side*163,-518,281);
        for(int n=0;n<4;++n)
        {
            const FVector Next = End + FVector(side*(n%2?8:18),0,6+(n%3)*5);
            Pipe(F::Dust,End,Next,n==0?1.5f:1.f);
            if(n==1) Pipe(F::Dust,End,End+FVector(side*15,0,-9),.8f);
            End=Next;
        }
    }
}

void AMotelRoom::EntryAndLighting()
{
    using F = EFinish;
    // Double doors under the sign, bolted shut at opening of the encounter.
    if (Layout.PassageOn(0,0)==INDEX_NONE)
    {
        Box(F::DarkWood,{-740,0,119},{15,205,238});
        for (const int S : {-1,1})
        {
            const float y=S*46.5f;
            Box(F::Petrol,{-729,y,116},{9,89,229});
            Box(F::Walnut,{-722,y,151},{6,73,121});
            Box(F::BlueGlass,{-716,y,151},{5,63,111});
            Box(F::Steel,{-711,y,87},{6,74,4});
            Box(F::Steel,{-712,y-S*29,100},{6,4,25});
            Box(F::Oak,{-710,y,151},{8,91,16},FRotator(0,0,S*13));
        }
        Box(F::Coal,{-736,0,263},{11,86,29});
        Box(F::Petrol,{-728,0,263},{6,80,23});
        Lettering(TEXT("E X I T"),{-724,0,263},0,19,FColor(180,252,202));
    }
    Lamp({-662,0,255},FColor(116,204,162),31,265);

    // A roadside neon panel on the side wall gives a strong red reflection on the room.
    Box(F::Walnut,{-410,507,219},{241,13,82});
    Box(F::Coal,{-410,500,219},{230,5,72});
    for (const int s : {-1,1})
        Box(F::Neon,{-410,495,219.0+s*30},{214,2,2});
    Lettering(TEXT("V A C A N C Y"),{-410,493,220},-90,31,FColor(255,124,82));
    SignLight=Lamp({-406,456,216},FColor(255,85,48),73,412);

    // Three ceiling fixtures and their pools of diffused light.
    for (const int x : {-472,0,473})
    {
        Pipe(F::Coal,{double(x),0,347},{double(x),0,323},4);
        Shape(Round,F::Brass,{double(x),0,320},{67,67,8});
        Shape(Round,F::Cream,{double(x),0,315},{60,60,4});
        Shape(Round,x==0?F::Dust:F::Bulb,{double(x),0,312.8},{54,54,2});
        if(x!=0)
            Lamp({double(x),0,293},FColor(255,182,111),x>0?122.f:55.f,x>0?570.f:420.f,true);
    }
    Lamp({465,-259,212},FColor(96,158,202),47,495);
    Lamp({-346,-286,186},FColor(100,159,194),25,420);
    // Broad bounce from the boarded window and desk keeps approaching faces readable.
    Lamp({162,-91,169},FColor(184,201,198),62,553);
    Lamp({-220,141,166},FColor(140,179,193),38,575);

}
