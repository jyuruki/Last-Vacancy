#include "MotelRoom.h"

void AMotelRoom::BuildFerryArea(int32 Room)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[Room];
    const bool Hall=R.Module==FMotelLayout::DepartureHall,Quay=R.Module==FMotelLayout::Boarding;
    const bool Machines=R.Module==FMotelLayout::ShorePower;
    const auto B=[&](F K,FVector At,FVector Size,bool Block=false){Box(K,At,Size,FRotator::ZeroRotator,Block);};
    if(!Quay)
    {
        B(Hall||R.Module==FMotelLayout::Customs?F::TileAlt:F::Dust,{0,0,-10},{2.*R.Half.X,2.*R.Half.Y,20},true);
        B(Hall?F::Petrol:F::Steel,{0,0,R.Height+8.},{2.*R.Half.X,2.*R.Half.Y,16},true);
    }
    else BuildFerryWaterfront(Room);
    if(Hall)
    {
        auto* Grading=NewObject<UPostProcessComponent>(this);Grading->SetupAttachment(RootComponent);
        Grading->bUnbound=true;Grading->Priority=5;
        Grading->Settings.bOverride_AutoExposureMinBrightness=Grading->Settings.bOverride_AutoExposureMaxBrightness=true;
        Grading->Settings.AutoExposureMinBrightness=Grading->Settings.AutoExposureMaxBrightness=3.05f;
        Grading->Settings.bOverride_AutoExposureBias=true;Grading->Settings.AutoExposureBias=-.30f;
        Grading->Settings.bOverride_VignetteIntensity=true;Grading->Settings.VignetteIntensity=.22f;
        Grading->Settings.bOverride_BloomIntensity=true;Grading->Settings.BloomIntensity=.34f;
        AddInstanceComponent(Grading);Grading->RegisterComponent();
    }
    for(int side:{-1,1})for(int n:{-1,0,1})
    {
        const double X=n*(R.Half.X*.64),Y=side*R.Half.Y*.55,Height=R.Height-(Hall?90.:57.);
        for(int s:{-1,1})Pipe(F::Steel,{X+s*37.,Y,R.Height-5.},{X+s*37.,Y,Height},2.6);
        B(F::Petrol,{X,Y,Height},{105,22,8});B(F::Bulb,{X,Y,Height-5.},{93,12,3});
        Lamp({X,Y,Height-23.},side>0?FColor(255,213,166):FColor(172,211,216),Hall?345:Machines?282:244,FMath::Max(690.,R.Half.Y+125.));
    }
    const auto Case=[&](FVector Floor,double Long,double Wide,double High,F Color)
    {
        const FVector Mid=Floor+FVector(0,0,High*.5);
        B(Color,Mid,{Long,Wide,High});B(F::DarkWood,Floor+FVector(0,0,High*.58),{Long+1,Wide+1,2});
        for(int s:{-1,1})B(F::Tobacco,Mid+FVector(s*Long*.28,0,0),{4,Wide+2,High+2});
        B(F::Steel,Floor+FVector(0,2,High+4.),{Long*.21,3,4});B(F::Cream,Floor+FVector(8,-Wide*.5-1,High*.61),{9,2,13});
    };
    const auto Seat=[&](double X,double Y,int Count,int Facing)
    {
        const double Span=Count*65.;
        for(int end:{-1,1})B(F::Steel,{X+end*(Span*.5-28.),Y,22},{10,51,44},true);
        B(F::Steel,{X,Y,42},{Span+2,10,8});
        for(int i=0;i<Count;++i)
        {
            const double C=X+(i-(Count-1)*.5)*65.;
            B(F::Teal,{C,Y,48},{59,49,12},true);Box(F::Petrol,{C,Y-Facing*25.,74.},{59,8,50},FRotator(0,0,Facing*8),true);
            B(F::Brass,{C+28.,Y,64},{3,31,5});
        }
    };
    if(Hall)
    {
        // The ticket office follows an unbroken stretch of facade. A district
        // can buy any free side of the hall, including the old cashier position.
        const double CounterX=R.Half.X-136.;
        double CounterY=0.;
        bool FullOffice=false;
        for(double Y:{177.,-177.,R.Half.Y-328.,328.-R.Half.Y,0.})
        {
            if(FMath::Abs(Y)+316.>R.Half.Y || !CanFurnish(Room,{CounterX,Y},{125.,306.}))continue;
            CounterY=Y;FullOffice=true;break;
        }
        if(FullOffice)
        {
            const FVector Shift(R.Half.X-960.,CounterY-177.,0.);
            BuildingAt+=Shift;
            B(F::Petrol,{824,177,55},{214,506,110},true);
            B(F::Walnut,{820,177,112},{233,522,8});
            for(int i=0;i<3;++i)
            {
                const double Y=177.+(i-1)*164.;
                B(F::DarkWood,{885,Y,173},{11,134,103});B(F::BlueGlass,{878,Y,179},{4,119,78});
                B(F::Steel,{871,Y,182},{4,3,72});B(F::Brass,{868,Y,141},{8,55,4});
                B(F::Cream,{872,Y,225},{5,48,22});Lettering(*FString::Printf(TEXT("%02d"),i+1),{868,Y,225},180,18,FColor(73,80,68));
                B(F::Brass,{740,Y,120},{19,49,8});
                for(int k=-1;k<=1;++k)B(F::DarkWood,{715,Y+k*38.,56},{4,3,84});
            }
            B(F::DarkWood,{929,176,350},{16,606,203});B(F::Brass,{918,176,350},{5,598,195});B(F::Coal,{914,176,350},{5,587,186});
            Lettering(TEXT("B L A C K W A T E R     L I N E S"),{907,176,417},180,24,FColor(246,212,148));
            const TCHAR* Sailings[]={TEXT("18 40     ORISON ISLAND       2"),TEXT("20 10     GREYBANK            4"),TEXT("23 15     NORTH SPIT          1")};
            for(int k=0;k<3;++k)
            {
                const double Z=377.-k*41.;
                B(F::Steel,{912,176,Z-17.},{2,545,1.5});
                Lettering(Sailings[k],{908,176,Z},180,20,FColor(231,218,164));
            }
            Lamp({689,177,359},FColor(255,202,131),180,480);
            for(double Y:{75.,277.})
            {
                if(!CanFurnish(Room,{457.+Shift.X,Y+Shift.Y},{194.,20.}))continue;
                for(double X:{281.,457.,633.})
                {
                    Shape(Round,F::Steel,{X,Y,5},{34,34,10});Shape(Round,F::Petrol,{X,Y,53},{8,8,96});
                    Shape(Ball,F::Brass,{X,Y,100},{13,13,13});
                }
                B(F::Maroon,{457,Y,83},{352,4,13},true);
            }
            BuildingAt-=Shift;
        }
        else
        {
            // A facade with several exits has room for individual ticket booths.
            for(double Y=-R.Half.Y+145.;Y<R.Half.Y-145.;Y+=230.)
            {
                if(!CanFurnish(Room,{CounterX,Y},{122.,94.}))continue;
                B(F::Petrol,{CounterX,Y,53},{212.,156.,106.},true);
                B(F::Walnut,{CounterX-4.,Y,110},{228.,164.,8.});
                B(F::DarkWood,{CounterX+67.,Y,174.},{12.,153.,127.});
                B(F::BlueGlass,{CounterX+58.,Y,177.},{4.,132.,91.});
                B(F::Brass,{CounterX+49.,Y,137.},{10.,69.,4.});
                Lettering(TEXT("TICKETS"),{CounterX+53.,Y,226.},180.,15.,FColor(251,226,161));
            }
        }
        for(double X:{84.,510.})if(CanFurnish(Room,{X,-558.},{137.,35.}))Seat(X,-558.,4,1);
        // Ribbed roof frames, a clerestory and an analogue concourse clock.
        for(double X:{-690.,-175.,365.,795.})
        {
            Pipe(F::Steel,{X,-727.,397},{X,0,554},12.);Pipe(F::Steel,{X,0,554},{X,727.,397},12.);
            Pipe(F::Steel,{X,-728.,402},{X,728.,402},9.);
            for(int k=-2;k<3;++k)Pipe(F::Steel,{X,k*221.,402},{X,(k+.5)*221.,535.-FMath::Abs(k+.5)*25.},5.);
        }
        BuildingAt.Y+=R.Half.Y-750.;
        Shape(Round,F::Brass,{-270,719,281},{124,124,10},FRotator(0,0,90));
        Shape(Round,F::Cream,{-270,712,281},{112,112,9},FRotator(0,0,90));
        for(int n=0;n<12;++n){const double A=n*PI/6.;Box(F::Coal,{-270+47*FMath::Sin(A),706,281+47*FMath::Cos(A)},{3,2,8},FRotator(0,0,0));}
        Pipe(F::Coal,{-270,702,281},{-292,702,294},4.);Pipe(F::Maroon,{-270,701,281},{-247,701,323},3.);
        BuildingAt.Y-=R.Half.Y-750.;
        GridLights.Add(Lamp({180,-160,276},FColor(247,202,138),0,820));
        if(CanFurnish(Room,{145,-R.Half.Y+29.},{81.,20.}))
            FerryPrint(TEXT("Orison"),{145,-R.Half.Y+29.,234},{0,1,0},149,224);
        for(double X:{-550.,624.})
        {
            const FVector C(X,-R.Half.Y+21.,304.);
            B(F::Petrol,C,{306,8,112});B(F::BlueGlass,C+FVector(0,6,0),{290,3,97});
            for(int j=-2;j<=2;++j)B(F::Cream,C+FVector(j*49.,9.,0),{4,3,97});
            B(F::Steel,C+FVector(0,9,10),{291,3,4});
        }
    }
    else if(R.Module==FMotelLayout::Baggage)
    {
        // Oval reclaim carousel. Its roller bed, luggage and drive all sit on the
        // same continuous plinth, leaving a circulation lane on each side.
        const FVector C(0,244,0);
        B(F::Petrol,C+FVector(0,0,34),{630,173,68},true);B(F::Steel,C+FVector(0,0,69),{635,201,9});
        for(int s:{-1,1})
        {
            Shape(Round,F::Steel,C+FVector(s*316.,0,36),{195,195,72},FRotator::ZeroRotator,true);
            Shape(Round,F::Coal,C+FVector(s*316.,0,75),{192,192,10});
        }
        B(F::Coal,C+FVector(0,0,76),{632,195,9});
        for(int i=-12;i<=12;++i)B(F::Steel,C+FVector(i*25.,0,81.4),{3.5,187,2.});
        B(F::Petrol,C+FVector(0,0,85),{590,54,13});
        Case(C+FVector(-183,-58,82),76,39,33,F::Leather);Case(C+FVector(83,57,82),65,42,45,F::Walnut);
        Case(C+FVector(253,-54,82),61,38,26,F::Maroon);
        for(double X:{-269.,261.})Pipe(F::Steel,{X,244,412},{X,244,291},4.);
        B(F::Petrol,{0,244,269},{579,20,52});B(F::Cream,{0,231,269},{566,3,44});
        Lettering(TEXT("B W L      /      0 2"),{0,227,269},-90,27,FColor(44,81,77));
        for(int j=0;j<3;++j)
        {
            const double X=35.+j*143.,Y=R.Half.Y-109.;
            if(!CanFurnish(Room,{X,Y},{55.,52.}))continue;
            B(F::Steel,{X,Y,56},{105,95,112},true);
            for(int n=0;n<3;++n)B(F::Jade,{X,Y-51.,28.+n*33.},{92,4,24});
        }
        // Service rollers emerge from a high ribbed opening above the driving motor.
        if(CanFurnish(Room,{365,R.Half.Y-36.},{203.,19.}))
        {
            B(F::Steel,{365,R.Half.Y-26.,171},{403,16,163});B(F::Coal,{365,R.Half.Y-37.,160},{380,6,120});
            for(int j=0;j<7;++j)B(F::Dust,{365,R.Half.Y-44.,119.+j*15.},{367,4,8.});
        }
        for(int k=0;k<6;++k)
        {
            const double X=-647.+k*173.;Box(F::Brass,{X,-16,.8},{69,12,1.2},FRotator(0,23.,0));
        }
    }
    else if(Machines)
    {
        for(int i=0;i<2;++i)
        {
            const FVector C(i?463.:-420.,248.,0);
            B(F::Steel,C+FVector(0,0,14),{298,131,28},true);
            B(F::Petrol,C+FVector(0,0,38),{259,109,43},true);
            Shape(Round,F::Jade,C+FVector(0,0,82),{91,91,208},FRotator(90,0,0),true);
            for(int k=-4;k<=4;++k)Shape(Round,F::Steel,C+FVector(k*22.,0,82),{95,95,5},FRotator(90,0,0));
            Shape(Round,F::Maroon,C+FVector(114,0,82),{103,103,30},FRotator(90,0,0));
            B(F::Petrol,C+FVector(-14,0,138),{91,62,26});B(F::Rust,C+FVector(15,0,154),{22,29,5});
            Pipe(F::Steel,C+FVector(-112.,14.,91),C+FVector(-112.,14.,366.),19.);
            Pipe(F::Steel,C+FVector(-112.,14.,366.),C+FVector(-112.,539.,366.),19.);
        }
        for(int i=0;i<4;++i)
        {
            const double X=-597+i*153.,Y=R.Half.Y-64.;
            if(!CanFurnish(Room,{X,Y},{68.,52.}))continue;
            B(F::Petrol,{X,Y,106},{133,75,212},true);
            B(F::Jade,{X,Y-40.,119},{120,5,167});
            for(int k=0;k<3;++k){B(F::Coal,{X-27+k*26.,Y-45.,158},{19,5,23});B(F::Cream,{X-27+k*26.,Y-49.,160},{14,2,14});}
            for(int k=0;k<3;++k)B(F::Steel,{X,Y-46.,58.+k*11.},{89,3,3});
        }
        GridLights.Add(Lamp({0,262,286},FColor(140,227,187),0,830));
        FerryPrint(TEXT("ShoreCircuit"),{-112,R.Half.Y-36.,306},{0,-1,0},316,190);
        for(double X:{-507.,417.})
        {
            Pipe(F::Rust,{X,-680.,423.},{X,659.,423.},25.);
            for(double Y:{-565.,-182.,202.,590.})Shape(Round,F::Steel,{X,Y,423.},{32,32,7},FRotator(0,0,90));
        }
        for(int n=0;n<3;++n)
        {
            const double Cy=-380.+n*128.;Shape(Round,F::Steel,{1009.,Cy,249.},{79,79,11},FRotator(90,0,0));
            Shape(Round,F::Cream,{1001.,Cy,249.},{68,68,4},FRotator(90,0,0));
            Pipe(F::Coal,{996.,Cy,249.},{996.,Cy-18.,266.},3.5);
        }
    }
    else if(R.Module==FMotelLayout::Customs)
    {
        B(F::Petrol,{269,190,12},{282,131,24},true);
        for(int X:{152,385})for(int Y:{143,234})B(F::Steel,{double(X),double(Y),54},{10,10,81});
        B(F::Walnut,{269,190,100},{295,143,14},true);
        Case({254,180,107},109,57,31,F::Leather);Case({372,212,107},46,38,23,F::Rust);
        FWallMount Lockers;
        if(ReserveWall(Room,TEXT("CustomsEvidence"),3,-520.,135.,0.,350.,101.,Lockers))
        {
            const FVector Front=Lockers.Front,Across=FVector::CrossProduct(FVector::UpVector,Front);
            const FVector Back=Lockers.Surface-R.Center;
            const auto Mounted=[&](F Material,double D,double T,double Z,FVector Size,bool Solid=false)
            {Box(Material,Back+Front*D+Across*T+FVector(0,0,Z),Size,Front.Rotation(),Solid);};
            Mounted(F::Petrol,31.,0,93.,{54,270,186},true);
            Mounted(F::Steel,32.,0,5.,{55,269,9});
            for(int Side:{-1,1})Mounted(F::Steel,57.,Side*132.,95.,{5,4,176});
            for(int i=0;i<4;++i)for(int j=0;j<4;++j)
            {
                const double AcrossRow=(i-1.5)*66.;
                Mounted(F::Teal,60.,AcrossRow,27.+j*40.,{5,60,34});
                Mounted(F::Brass,64.,AcrossRow,29.+j*40.,{6,19,5});
            }
            FerryPrint(TEXT("PilotChart"),Back+Front*6.+FVector(0,0,282.),Front,225,129);
        }
        if(CanFurnish(Room,{-325,-509},{103.,35.}))Seat(-325,-509,3,1);
        // The bonded inspection counter is enclosed with small panes of wired glass.
        for(int j=0;j<3;++j)
        {
            const double Cy=-295.+j*117.;B(F::Walnut,{685.,Cy,233.},{8,111,119});
            B(F::BlueGlass,{679.,Cy,234.},{4,100,105});B(F::Steel,{674.,Cy,247.},{3,101,3});
            B(F::Steel,{674.,Cy,234.},{3,3,105});
        }
        B(F::Walnut,{476.,-653.,231.},{204,8,49});
        Lettering(TEXT("B O N D E D"),{476.,-646,231},90,22,FColor(228,213,170));
    }
    else if(R.Module==FMotelLayout::MailShed)
    {
        const FVector C(146,410,0);
        B(F::DarkWood,C+FVector(0,0,107),{435,91,214},true);
        for(int row=0;row<4;++row)for(int col=0;col<7;++col)
        {
            const FVector Slot=C+FVector((col-3)*59.,-49,28.+row*52.);
            B(F::Coal,Slot,{53,5,44});
            if((row+2*col)%3!=1)B(F::Cream,Slot+FVector(1,-4.,-13.),{39.-(col%3)*4.,4,13.+row%2*5});
            B(F::Brass,Slot+FVector(0,-4,19.),{13,3,3});
        }
        for(int i=0;i<3;++i)
        {
            const double X=-603.+i*119.,Y=-510.+i%2*53.;
            if(!CanFurnish(Room,{X,Y},{58.,52.}))continue;
            B(F::Walnut,{X,Y,43},{104,94,86},true);
            for(int k:{-1,1})B(F::Steel,{X+k*34.,Y,43},{6,97,89});
            if(i<2)Case({X,Y,87},68,49,44,F::Tobacco);
        }
        for(double Y:{-337.,112.,558.})Pipe(F::Steel,{-718.,Y,R.Height-6.},{-718.,Y,R.Height-55.},5.);
        B(F::Steel,{-718,112,R.Height-58.},{13,901,9});
        for(int i=0;i<4;++i)
        {
            const double Y=-263.+i*235.;Pipe(F::Tobacco,{-718.,Y,328},{-718.,Y,243},4.);
            Shape(Ball,F::Tobacco,{-718.,Y,206},{53,43,78});
        }
        if(CanFurnish(Room,{-264,R.Half.Y-33.},{130.,19.}))
            FerryPrint(TEXT("MailRoutes"),{-264,R.Half.Y-33.,238},{0,-1,0},254,152);
        for(int j=0;j<3;++j)
        {
            const double Y=-370.+j*218.;B(F::DarkWood,{0,Y,R.Height-17.},{2*R.Half.X-35.,29,29});
            for(int s:{-1,1})Pipe(F::Tobacco,{s*(R.Half.X-34.),Y,R.Height-104.},{s*(R.Half.X-132.),Y,R.Height-26.},11.);
        }
    }
    else if(Quay)
    {
        for(double X:{-937.,-279.,362.,1040.})
        {
            Pipe(F::Steel,{X,-940.,R.Height-11.},{X,940.,R.Height-11.},15.);
            for(int k=-2;k<2;++k)Pipe(F::Petrol,{X,k*398.,R.Height-14.},{X,(k+.5)*398.,R.Height-79.},8.);
        }
        Lettering(TEXT("B E R T H    0 4"),{41.,-931.,292.},90,33,FColor(243,205,146));
    }
}
