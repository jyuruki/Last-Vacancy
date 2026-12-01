#include "MotelRoom.h"
#include "MotelDestination.h"

void AMotelRoom::BuildDestinationProp(const FMotelInterior::FFixture& Obj,float Ceiling,bool Port)
{
    using namespace MotelDestination;using F=EFinish;using P=EProp;
    const P Kind=P(Obj.Model);
    const FRotator Rotation(0,Obj.Yaw,0);
    const FVector X=Rotation.Vector(),Y(-X.Y,X.X,0),Z=FVector::UpVector;
    const double A=FMath::Abs(X.X)*Obj.Half.X+FMath::Abs(X.Y)*Obj.Half.Y;
    const double B=FMath::Abs(Y.X)*Obj.Half.X+FMath::Abs(Y.Y)*Obj.Half.Y;
    const double Scale=A/Footprint(Kind).X;
    const auto At=[&](double U,double V,double H){return Obj.Center+X*(U*A)+Y*(V*B)+Z*(H*Scale);};
    const auto Block=[&](F Finish,double U,double V,double H,double W,double D,double Tall){Box(Finish,At(U,V,H),{W*A,D*B,Tall*Scale},Rotation,true);};
    const auto Oval=[&](F Finish,double U,double V,double H,double W,double D,double Tall){Shape(Ball,Finish,At(U,V,H),{W*A,D*B,Tall*Scale},Rotation);};
    const auto Drum=[&](F Finish,double U,double V,double H,double W,double D,double Tall){Shape(Round,Finish,At(U,V,H),{W*A,D*B,Tall*Scale},Rotation,true);};
    const auto Rod=[&](F Finish,double U,double V,double H,double U2,double V2,double H2,double Width){Pipe(Finish,At(U,V,H),At(U2,V2,H2),Width*Scale);};
    const auto Axle=[&](F Finish,double U,double V,double H,double Diaz,double Length)
    {Shape(Round,Finish,At(U,V,H),{Diaz*Scale,Diaz*Scale,Length*Scale},FRotationMatrix::MakeFromZ(Y).Rotator());};
    const auto Frame=[&](double Top,double W=.87,double D=.80)
    {for(int I:{-1,1})for(int J:{-1,1})Block(F::Steel,I*W,J*D,Top*.5,.07,.09,Top);};
    const auto Bench=[&](F Seat,double H)
    {Frame(H,.79,.67);Block(Seat,0,0,H,1.9,1.65,9);};
    const auto Wheels=[&](double Height,double R)
    {for(int I:{-1,1})for(int J:{-1,1}){Axle(F::Coal,I*.64,J*.78,Height,R,15);Axle(F::Steel,I*.64,J*.80,Height,R*.56,16);}};
    const auto BoxCargo=[&](double U,double V,double H,double W,double D,double Tall,F Colour)
    {Block(Colour,U,V,H,W,D,Tall);for(int I:{-1,1})Block(F::Tobacco,U+I*W*.28,V,H+.6,W*.062,D*1.012,Tall+1.3);};
    const auto Text=[&](const TCHAR* Copy,double U,double V,double H,double Size,FColor Tint)
    {Lettering(Copy,At(U,V,H),(Y*-1.).Rotation().Yaw,Size*Scale,Tint);};
    const auto Roof=[&](F Tint,double H){Frame(H);Block(Tint,0,0,H,1.98,1.98,10);};
    const auto Tank=[&](double U,double V,double H,double W,double D,double Height,F Tint){
        Drum(Tint,U,V,H,W,D,Height);Oval(Tint,U,V,H+Height*.47,W,D,Height*.21);
        Drum(F::Steel,U,V,H-Height*.38,W*1.025,D*1.025,6);};
    const F Metal=Port?F::Petrol:F::Teal;
    const FColor Ink(255,229,161);
    // Every visible island has a single capsule obstruction matching the route
    // solver's footprint; a character cannot jump onto its decorative trim.
    auto* Stop=NewObject<UBoxComponent>(this);Stop->SetupAttachment(RootComponent);Stop->SetMobility(EComponentMobility::Static);
    const double Top=Ceiling+390.;
    Stop->SetRelativeLocation(Obj.Center+Z*(Top*.5));Stop->SetBoxExtent(FVector(Obj.Half,Top*.5));
    Stop->CanCharacterStepUpOn=ECB_No;
    Stop->SetWalkableSlopeOverride(FWalkableSlopeOverride(WalkableSlope_Unwalkable,0.f));
    Stop->SetCollisionEnabled(ECollisionEnabled::QueryOnly);Stop->SetCollisionObjectType(ECC_WorldStatic);
    Stop->SetCollisionResponseToAllChannels(ECR_Ignore);Stop->SetCollisionResponseToChannel(ECC_Pawn,ECR_Block);
    Stop->SetGenerateOverlapEvents(false);Stop->SetCanEverAffectNavigation(false);
    AddInstanceComponent(Stop);Stop->RegisterComponent();
    if(Obj.AgainstWall)
    {
        // Plinths and cable backs run to the finished wall face. Freestanding
        // market stock, plants and hose reels sit on their own feet.
        switch(Kind)
        {
        case P::Washer:case P::Dispatch:case P::Radio:case P::Mirror:case P::Sewing:
            Block(Port?F::Steel:F::DarkWood,0,.81,33,1.65,.38,66);break;
        case P::Wardrobe:case P::Archive:case P::Postboxes:case P::Newspaper:
            Block(F::DarkWood,0,.83,68,1.68,.34,136);break;
        case P::Boiler:case P::TorpedoTank:
            for(int I:{-1,1})Rod(F::Rust,I*.43,.10,121,I*.43,.99,121,8);break;
        default:break;
        }
    }
    switch(Kind)
    {
#include "MotelMallFixtures.inl"
    case P::Press:
        Block(F::Coal,0,0,12,1.85,1.55,24);
        for(int Side:{-1,1}){Block(Metal,Side*.71,0,83,.28,1.29,143);Rod(F::Steel,Side*.52,0,44,Side*.52,0,153,7);}
        Block(Metal,0,0,155,1.67,1.34,28);Block(F::Steel,0,-.15,53,1.55,1.37,17);
        Drum(F::Rust,0,0,124,.61,.77,45);Block(F::Tobacco,0,0,94,1.18,1.06,16);Axle(F::Brass,-.73,-.74,84,41,10);break;
    case P::Turbine:
        Bench(Metal,39);Axle(F::Steel,0,0,111,137,45);
        for(int I=0;I<12;++I){const double Angle=I*PI/6.;const double E=Angle+.28;
            Rod(F::Brass,.13*FMath::Cos(Angle),-.43,111+14*FMath::Sin(Angle),.62*FMath::Cos(E),-.43,111+61*FMath::Sin(E),12);}
        Axle(F::Coal,0,-.47,111,29,19);Rod(F::Rust,-.84,0,42,-.84,0,103,14);break;
    case P::Dish:
        Drum(F::Coal,0,0,7,1.46,1.35,14);Rod(Metal,0,0,10,0,0,129,12);
        for(int I=0;I<16;++I){const double Angle=I*PI/8.,E=(I+1)*PI/8.;
            const auto Rim=[&](double T){return At(.85*FMath::Cos(T),.28+.43*FMath::Sin(T),155+53*FMath::Sin(T));};
            Pipe(F::Steel,At(0,-.04,125),Rim(Angle),4.*Scale);Pipe(F::Cream,Rim(Angle),Rim(E),5.*Scale);
            if(I%4==0)Pipe(F::Brass,Rim(Angle),At(0,.79,100),2.4*Scale);}
        Oval(F::Rust,0,.78,102,.16,.15,14);break;
    case P::Capsule:
        Drum(Metal,0,0,13,1.73,1.64,26);Drum(F::BlueGlass,0,0,102,1.27,1.21,155);
        Oval(F::Steel,0,0,184,1.56,1.49,53);
        for(int I=0;I<8;++I){const double Angle=I*PI/4.;Rod(F::Brass,.70*FMath::Cos(Angle),.69*FMath::Sin(Angle),22,.70*FMath::Cos(Angle),.69*FMath::Sin(Angle),178,4.);}
        for(int H:{40,139,169})Drum(Metal,0,0,H,1.49,1.41,7);
        Block(F::Coal,0,-.73,71,.58,.17,51);Text(TEXT("C-07"),0,-.825,74,12,Ink);break;
    case P::Safe:
        Block(F::Coal,0,0,7,1.92,1.65,14);Block(Metal,0,0,89,1.84,1.5,157);
        Block(F::Steel,0,-.79,89,1.63,.12,140);Axle(F::Coal,0,-.85,102,64,9);
        for(int I=0;I<6;++I){const double Angle=I*PI/3.;Rod(F::Brass,0,-.94,101,.28*FMath::Cos(Angle),-.94,101+29*FMath::Sin(Angle),3.8);}
        for(int S:{-1,1})Block(F::Rust,.77,-.84,88+S*41,.16,.16,19);break;
    case P::Orrery:
        Drum(F::Walnut,0,0,41,1.52,1.55,82);Drum(F::Brass,0,0,87,1.84,1.75,6);Oval(F::Bulb,0,0,131,.28,.29,27);
        for(int R=0;R<3;++R){const double K=.36+R*.22;auto Ring=[&](double Angle){return At(K*FMath::Cos(Angle),K*.80*FMath::Sin(Angle),131.+(R-1)*40.*FMath::Sin(Angle));};
            for(int I=0;I<20;++I)Pipe(F::Brass,Ring(I*PI/10.),Ring((I+1)*PI/10.),2.6*Scale);
            Shape(Ball,R==1?F::Jade:F::Rust,Ring(1.+2.4*R),FVector((12.+R*4.)*Scale));}
        break;
    case P::KilnRack:
        Block(F::Rust,0,0,40,1.85,1.68,80);Oval(F::Tobacco,0,0,81,1.8,1.64,84);
        Block(F::Coal,0,-.83,37,.80,.05,46);Block(F::Bulb,0,-.86,26,.67,.035,7);
        for(int I=-2;I<=2;++I)Rod(F::Steel,I*.14,-.89,17,I*.14,-.89,55,3);
        Drum(F::Rust,.55,.35,141,.30,.32,106);Drum(F::Steel,.55,.35,196,.38,.39,7);break;
    case P::Dynamo:
        Block(F::Coal,0,0,10,1.93,1.64,20);Axle(Metal,0,.07,67,98,88);
        Axle(F::Steel,0,-.67,67,85,9);Axle(F::Brass,0,-.75,67,51,11);
        for(int S:{-1,1}){Drum(F::Cream,S*.42,0,124,.17,.22,33);
            for(int I=0;I<4;++I)Drum(Metal,S*.42,0,112+I*7,.26,.32,3);}
        Rod(F::Rust,-.42,0,143,.42,0,143,5);break;
    case P::Loom:
        Bench(F::Oak,59);for(int I:{-1,1}){Rod(F::Walnut,I*.82,-.68,55,I*.82,.51,149,9);
            Rod(F::Walnut,I*.82,.51,149,I*.82,.70,57,8);}
        Rod(F::Steel,-.82,.49,145,.82,.49,145,7);Rod(F::Brass,-.82,-.63,71,.82,-.63,71,8);
        for(int I=-12;I<=12;++I)Rod(I%4?F::Cream:F::Maroon,I*.060,-.63,72,I*.060,.49,144,1.5);
        Block(F::Tobacco,0,-.25,97,1.68,.08,6);break;
    case P::Microscope:
        Bench(F::Steel,85);for(int I:{-1,1}){Block(F::Coal,I*.45,0,90,.55,.67,7);Rod(Metal,I*.45,.16,92,I*.45,.16,130,7);
            Rod(F::Steel,I*.45,.16,129,I*.45,-.28,143,9);Rod(F::Brass,I*.45,-.27,150,I*.45,-.27,128,7);
            Block(F::Steel,I*.45,-.15,111,.48,.59,3);}
        break;
    case P::Organ:
        Block(F::Walnut,0,0,43,1.86,1.50,86);
        for(int I=-8;I<=8;++I){const double Height=114.+4.*FMath::Abs(I);Rod(F::Steel,I*.10,.38,79,I*.10,.38,Height,7);
            Block(F::Cream,I*.102,-.73,76,.092,.38,3);if(I%3)Block(F::Coal,I*.102+.035,-.63,79,.048,.22,4);}
        Block(F::Brass,0,-.68,95,1.81,.10,6);break;
    case P::Gantry:
        for(int I:{-1,1})Block(F::Coal,I*.81,0,6,.29,1.82,12);
        Frame(173,.8,.7);
        Block(Metal,0,0,177,1.89,1.62,12);Rod(F::Steel,-.8,-.7,148,.8,-.7,173,6);
        Block(F::Rust,.27,0,158,.35,.56,25);Rod(F::Coal,.27,0,149,.27,0,87,3);
        Oval(F::Brass,.27,0,83,.13,.14,15);BoxCargo(.25,0,25,.79,.98,48,F::Oak);break;
    case P::Fountain:
        Drum(F::TileAlt,0,0,14,1.98,1.98,28);Drum(F::Jade,0,0,29,1.69,1.69,3);
        Drum(F::Plaster,0,0,55,.38,.38,58);Oval(F::Cream,0,0,83,1.14,1.14,25);
        Drum(F::Tobacco,0,0,105,.17,.17,40);Oval(F::Cream,0,0,128,.59,.59,16);
        Oval(F::Brass,0,0,143,.15,.15,19);break;
    case P::Bandstand:
        Drum(F::Oak,0,0,30,1.95,1.93,60);
        for(double U:{-.67,.67})for(double V:{-.62,.62})Rod(F::Cream,U,V,48,U,V,249,10);
        Oval(F::Maroon,0,0,252,1.95,1.90,60);Drum(F::Brass,0,0,244,1.90,1.85,7);
        for(int J=-2;J<=2;++J)Block(F::Walnut,J*.28,.41,88,.19,.28,55);
        Rod(F::Steel,0,-.31,60,0,-.31,144,4);Oval(F::Coal,0,-.31,147,.045,.08,13);break;
    case P::FilmScreen:
        for(int I:{-1,1}){Block(F::DarkWood,I*.83,.21,144,.065,.16,288);Rod(F::Steel,I*.83,-.65,0,I*.83,.21,225,9);}
        Block(F::Coal,0,.16,209,1.96,.11,141);Block(F::Cream,0,.09,210,1.87,.035,128);
        Text(TEXT("L A S T   S H O W"),0,.056,211,13, FColor(97,79,59));break;
    case P::TicketKiosk:
        Block(Metal,0,0,58,1.74,1.70,116);Frame(184,.77,.71);
        Block(F::BlueGlass,0,.68,147,1.52,.10,66);Block(F::Cream,0,0,191,1.93,1.87,16);
        Block(F::Maroon,0,-.87,179,1.79,.08,25);Text(TEXT("TICKETS"),0,-.927,180,12,Ink);
        Block(F::Brass,0,-.79,109,1.86,.37,7);break;
    case P::Trailer:case P::Sedan:
    {
        const bool Long=Kind==P::Trailer;Wheels(26,53);
        Oval(F::Steel,0,0,51,1.96,1.76,52);Block(Long?F::Cream:Metal,0,0,73,1.86,1.70,57);
        if(Long){
            Block(F::Cream,0,0,130,1.84,1.67,102);Oval(F::Steel,0,0,183,1.84,1.69,33);
            for(int I:{-1,1}){Block(F::Steel,I*.52,-.85,138,.48,.06,46);Block(F::BlueGlass,I*.52,-.90,139,.44,.025,39);}
            Block(F::Jade,0,-.85,104,.34,.07,114);Block(F::Steel,0,-.91,135,.23,.035,35);
        }else{
            Oval(F::BlueGlass,-.10,0,108,1.12,1.48,77);Oval(Metal,-.10,0,137,.85,1.37,20);
            for(int I:{-1,1}){Block(F::Brass,.90,I*.55,72,.08,.22,15);Block(F::Rust,-.92,I*.61,73,.06,.20,11);}
        }break;
    }
    case P::TravelCases:
        for(int J=0;J<3;++J){double U=(J-1)*.61;BoxCargo(U,J%2*.33-.14,24,.62,1.06,48,J==1?F::Leather:F::Tobacco);
            Rod(F::Brass,U-.09,-.13,48,U-.09,-.13,55,3);Rod(F::Brass,U-.09,-.13,55,U+.09,-.13,55,3);}
        BoxCargo(-.36,.02,67,.76,.88,35,F::Maroon);break;
    case P::GasPump:
        Block(F::Dust,0,0,7,1.85,1.76,14);Block(F::Maroon,0,0,56,1.28,1.26,89);
        Block(F::Cream,0,0,124,1.46,1.33,51);Block(F::Coal,0,-.68,130,.95,.035,19);
        Text(TEXT("39  9/10"),0,-.72,130,7,Ink);Oval(F::Cream,0,0,157,.64,.52,31);
        Rod(F::Coal,.59,.03,122,.83,.03,52,5);Rod(F::Coal,.83,.03,52,.68,-.3,40,5);Rod(F::Coal,.68,-.3,40,.59,-.3,98,5);break;
    case P::Lift:
        for(int I:{-1,1}){Block(F::Steel,I*.64,0,125,.16,.28,250);Block(F::Teal,I*.64,0,122,.21,1.72,14);}
        Block(F::Coal,0,0,137,1.79,1.24,16);Oval(F::Rust,0,0,158,1.75,1.43,50);
        Oval(F::BlueGlass,-.1,0,193,.99,1.14,60);break;
    case P::Tyres:
        for(int I:{-1,1})for(int J=0;J<(I<0?3:5);++J){
            Drum(F::Coal,I*.44,0,10+17*J,.87,1.3,18);Drum(F::Steel,I*.44,0,19+17*J,.41,.62,2);}
        break;
    case P::Billiards:
        Bench(F::Walnut,78);Block(F::Jade,0,0,85,1.78,1.49,9);
        for(int I:{-1,1})for(int J:{-1,1})Drum(F::Coal,I*.84,J*.70,90,.09,.16,2);
        for(int I=0;I<6;++I)Oval(I%2?F::Cream:F::Maroon,.32+(I%3)*.055,(I/3)*.085,93,.046,.09,6);
        Rod(F::Oak,-.8,-.35,91,.66,-.54,91,2.8);break;
    case P::Jukebox:
        Block(F::Walnut,0,0,58,1.26,1.38,116);Oval(F::Tobacco,0,0,118,1.25,1.38,90);
        Oval(F::Maroon,0,-.64,110,1.04,.13,76);Oval(F::Brass,0,-.70,112,.83,.07,58);
        Block(F::Cream,0,-.71,83,.90,.065,23);for(int J=-2;J<=2;++J)Block(F::Brass,J*.17,-.71,44,.042,.055,47);break;
    case P::Booth:
        for(int I:{-1,1}){Block(F::Maroon,I*.70,0,34,.43,1.75,35);Block(F::Leather,I*.89,0,63,.14,1.78,63);}
        Block(F::Steel,0,0,37,.11,.13,74);Block(F::Cream,0,0,76,.83,1.53,8);break;
    case P::Bar:
        Block(F::Walnut,0,.09,50,1.88,1.16,100);Block(F::Oak,0,0,105,1.95,1.64,10);
        for(int I=-1;I<=1;++I){Rod(F::Brass,I*.55,.10,110,I*.55,.10,137,6);Rod(F::Brass,I*.55,.10,137,I*.55,-.12,137,6);}
        Rod(F::Brass,-.91,-.72,21,.91,-.72,21,8);break;
    case P::Piano:
        for(double U:{-.65,.65})Block(F::Coal,U,-.43,35,.09,.13,70);
        Block(F::Coal,-.37,.66,35,.10,.14,70);Block(F::Coal,0,-.15,83,1.68,.93,30);
        Oval(F::Coal,-.17,.31,82,1.38,1.14,30);Oval(F::Brass,-.17,.28,95,1.23,1.02,6);
        for(int I=-4;I<5;++I)Rod(F::Tobacco,I*.111,-.28,98,I*.115,.51,98,1.5);
        Box(F::Coal,At(-.02,.16,115),{1.58*A,1.24*B,5*Scale},FRotator(0,Obj.Yaw,-19));
        Rod(F::Brass,.51,.04,96,.51,.04,118,3);
        Block(F::Walnut,0,-.65,77,1.73,.34,20);for(int I=-10;I<=10;++I)Block(F::Cream,I*.078,-.73,89,.070,.23,3);
        for(int I=-4;I<=4;++I)Block(F::Coal,I*.155,-.65,91,.04,.14,3);
        Block(F::DarkWood,0,-.93,44,.78,.14,8);for(int I:{-1,1})Rod(F::Coal,I*.30,-.93,1,I*.30,-.93,40,5);break;
    case P::Speaker:
        for(int I:{-1,1}){Block(F::Coal,I*.45,0,66,.79,1.23,132);
            for(double H:{39.,87.}){Axle(F::Steel,I*.45,-.63,H,36,7);Axle(F::Coal,I*.45,-.67,H,24,8);}}break;
    case P::BanquetTable:
        for(int I:{-1,1})for(int J:{-1,1})Block(F::Walnut,I*.77,J*.34,37,.07,.10,74);
        Block(F::Cream,0,0,75,1.90,.99,7);Block(F::Maroon,0,0,79,1.9,.23,1.6);
        for(int I=-1;I<=1;++I)for(int J:{-1,1}){
            const double U=I*.56,V=J*.74;
            for(int Leg:{-1,1}){Block(F::Walnut,U+Leg*.105,V,20,.027,.24,40);}
            Block(F::Maroon,U,V,43,.32,.38,7);Block(F::Walnut,U,V+J*.19,62,.33,.056,39);
            Drum(F::White,U,J*.33,80,.16,.23,2);Oval(F::BlueGlass,U+.10,J*.19,85,.052,.08,12);}
        Drum(F::Brass,0,0,85,.07,.12,11);Rod(F::Cream,0,0,90,0,0,107,3.2);
        break;
    case P::Flowers:case P::Hedge:case P::Palm:
        if(Kind==P::Palm){Drum(F::Tobacco,0,0,25,.98,.98,50);Rod(F::Oak,0,0,40,.13,0,188,17);
            for(int K=0;K<8;++K){double T=K*PI*.25;Rod(Metal,.13,0,188,.43*FMath::Cos(T),.48*FMath::Sin(T),207,9);
                Oval(F::Jade,.55*FMath::Cos(T),.57*FMath::Sin(T),192,.57,.55,25);}}
        else{Block(F::Tobacco,0,0,20,1.90,1.58,40);for(int I=-2;I<=2;++I){
            Oval(F::Jade,I*.34,0,62,.52,1.39,Kind==P::Hedge?85:45);
            if(Kind==P::Flowers)for(int K:{-1,1})Oval(I%2?F::Maroon:F::White,I*.34,K*.38,86+I%3*5,.17,.33,17);}}break;
    case P::Parasol:
        Drum(F::Dust,0,0,10,.42,.42,20);Rod(F::Steel,0,0,13,0,0,217,6);
        Oval(F::Maroon,0,0,197,1.97,1.97,42);Drum(F::Cream,0,0,190,1.87,1.87,5);
        Drum(F::Oak,0,0,77,1.22,1.22,7);break;
    case P::Campfire:
        for(int I=0;I<11;++I){double T=I*2*PI/11.;Oval(F::Dust,.72*FMath::Cos(T),.71*FMath::Sin(T),11,.37,.46,25);}
        for(int J=-1;J<=1;++J)Rod(F::DarkWood,-.42,J*.19,14,.43,-J*.20,21,12);
        for(int I=-2;I<=2;++I)Oval(F::Rust,I*.14,.05,22,.22,.34,15);break;
    case P::Canoe:case P::RowBoat:case P::Tender:case P::Drydock:
    {
        const bool Motor=Kind==P::Tender,Dry=Kind==P::Drydock;const double H=Dry?96.:Motor?65.:38.;
        for(int I:{-1,1})Block(F::DarkWood,I*.49,0,H*.23,.15,1.66,H*.46);
        Oval(Motor?F::Teal:F::Oak,0,0,H,1.97,1.73,H*1.1);Oval(F::DarkWood,0,0,H*1.38,1.66,1.31,H*.38);
        for(int I:{-1,1})Block(F::Oak,I*.39,0,H*1.48,.10,1.34,6);
        if(Motor || Dry){Block(F::Cream,.15,0,H*1.56,.58,.92,45);Block(F::BlueGlass,.15,0,H*1.56+27,.54,.86,22);
            Block(F::Teal,.15,0,H*1.56+41,.70,1.01,6);}
        if(Dry)for(int J:{-1,1}){Block(F::Steel,0,J*.89,10,1.96,.10,20);Rod(F::Steel,-.7,J*.9,18,-.55,J*.45,97,12);}
        break;
    }
    case P::Wardrobe:
        Block(F::Walnut,0,0,88,1.70,1.33,176);
        for(int I:{-1,1}){Block(F::Tobacco,I*.42,-.69,90,.76,.07,150);Block(F::Brass,I*.14,-.75,94,.045,.06,13);}
        Block(F::Oak,0,0,178,1.86,1.42,8);break;
    case P::Mirror:
        Bench(F::Walnut,69);Block(F::Brass,0,.37,139,1.61,.13,129);Block(F::BlueGlass,0,.28,139,1.43,.04,111);
        for(int I:{-1,1})for(int J=0;J<4;++J)Oval(F::Bulb,I*.75,.24,96+J*27,.06,.08,8);break;
    case P::CageCart:case P::Cart:case P::Pallet:
        if(Kind!=P::Pallet)Wheels(13,26);
        Block(F::Steel,0,0,Kind==P::Pallet?8:30,1.88,1.75,14);
        if(Kind==P::CageCart){Frame(154);for(int K=-3;K<=3;++K)Rod(F::Steel,K*.27,.79,31,K*.27,.79,149,3);Block(F::Steel,0,0,153,1.83,1.69,5);}
        for(int J=0;J<3;++J){double U=(J-1)*.53;BoxCargo(U,.05,(Kind==P::Pallet?15:38)+23,.52,1.25,46,J%2?F::Oak:F::Tobacco);}
        if(Kind==P::Cart){Rod(F::Steel,-.80,.70,35,-.80,.70,81,6);Rod(F::Steel,-.80,-.70,35,-.80,-.70,81,6);Rod(F::Steel,-.8,-.7,81,-.8,.7,81,6);}break;
    case P::Washer:
        for(int I:{-1,1}){Block(F::Cream,I*.46,0,50,.85,1.50,100);Axle(F::Steel,I*.46,-.76,49,52,6);Axle(F::BlueGlass,I*.46,-.82,49,39,7);
            Block(F::Coal,I*.46,-.76,88,.56,.06,11);}break;
    case P::Ironer:
        Bench(Metal,77);for(int I:{-1,1})Block(F::Steel,I*.76,.1,98,.15,.72,62);
        Rod(F::Cream,-.74,.03,108,.74,.03,108,40);Block(F::White,0,-.33,83,1.14,.77,5);break;
    case P::Boiler:case P::TorpedoTank:
        for(int I:{-1,1}){Tank(I*.43,.12,71,.74,1.00,128,Kind==P::Boiler?F::Steel:F::Jade);
            Rod(F::Rust,I*.43,.13,135,I*.43,.13,165,9);Axle(F::Cream,I*.43,-.40,100,22,6);}
        Rod(F::Rust,-.43,.13,164,.43,.13,164,9);break;
    case P::Produce:case P::FishStall:case P::Bakery:
        Bench(Kind==P::FishStall?F::Steel:F::Oak,77);
        for(int I=-2;I<=2;++I)for(int J:{-1,1})
        {const double U=I*.32,V=J*.38;Oval(Kind==P::FishStall?F::BlueGlass:Kind==P::Bakery?F::Tobacco:(I%2?F::Maroon:F::Jade),U,V,87,.29,Kind==P::FishStall?.21:.42,Kind==P::Bakery?17:10);}
        if(Kind==P::Produce)Roof(F::Jade,176);
        if(Kind==P::Bakery){Block(F::Cream,0,.57,109,1.75,.11,67);Block(F::BlueGlass,0,.50,111,1.51,.04,50);}
        if(Kind==P::FishStall){Rod(F::Steel,-.83,.6,81,-.83,.6,166,5);Rod(F::Steel,-.83,.6,166,.72,.60,166,5);}
        break;
    case P::IceCream:
        Wheels(20,40);Block(F::Cream,0,0,65,1.67,1.50,70);Block(F::Maroon,0,0,95,1.74,1.57,10);
        for(int I:{-1,1}){Drum(F::Steel,I*.39,0,104,.48,.60,5);Rod(F::Steel,I*.70,0,101,I*.70,0,170,5);}
        Oval(F::Maroon,0,0,175,1.95,1.77,23);Text(TEXT("ICES"),0,-.78,64,18,Ink);break;
    case P::PhoneBooth:
        Roof(F::Teal,216);Block(F::DarkWood,0,.74,100,1.74,.12,198);for(int I:{-1,1}){
            Block(F::BlueGlass,I*.82,0,135,.07,1.5,113);Block(F::Teal,I*.82,0,55,.10,1.5,82);}
        Block(F::Coal,0,.56,117,.53,.23,52);Text(TEXT("PHONE"),0,-.85,202,12,Ink);break;
    case P::Newspaper:case P::Archive:case P::Postboxes:
        Frame(156);for(int L=0;L<4;++L){const double H=12.+L*38.;Block(F::Walnut,0,0,H,1.86,1.64,7);
            for(int J=-2;J<=2;++J){const double U=J*.32;
                Block(Kind==P::Newspaper?F::Cream:Kind==P::Postboxes?F::Brass:(J%2?F::Jade:F::Leather),U,0,H+17,.28,1.12,28);
                Block(Kind==P::Postboxes?F::Coal:F::Tobacco,U,-.57,H+19,.20,.04,4);}}
        break;
    case P::Bowling:
        Block(F::Oak,0,0,15,1.94,1.82,30);for(int J:{-1,1})Block(F::DarkWood,0,J*.83,32,1.93,.12,7);
        for(int K=0;K<6;++K){double U=.47+(K%3)*.13,V=(K/3)*.28-.15;Oval(F::Cream,U,V,48,.048,.14,32);Drum(F::Maroon,U,V,55,.037,.09,3);}
        Oval(F::Coal,-.65,.10,41,.11,.32,26);break;
    case P::ShootingStars:
        Bench(F::Maroon,76);Block(F::Teal,0,.62,130,1.82,.14,109);
        for(int I=-2;I<=2;++I){Rod(F::Brass,I*.31,.50,83,I*.31,.50,115+(I%2)*14,3);
            Axle(F::Cream,I*.31,.48,128+(I%2)*14,27,5);Axle(F::Maroon,I*.31,.44,128+(I%2)*14,12,6);}break;
    case P::Telescope:
        for(int I=0;I<3;++I){const double T=2.*PI*I/3.;Rod(F::Oak,.82*FMath::Cos(T),.82*FMath::Sin(T),0,0,0,111,7);}
        Rod(F::Steel,-.64,0,94,.66,0,158,17);Rod(F::Brass,.39,0,145,.80,0,165,24);break;
    case P::Projector:
        Bench(F::Tobacco,71);Block(F::Steel,0,0,96,.83,.76,43);
        for(int I:{-1,1}){Axle(F::Coal,I*.37,0,142,50,10);for(int K=0;K<4;++K){
            const double T=K*PI/2.;Axle(F::Steel,I*.37+.14*FMath::Cos(T),-.07,142+14*FMath::Sin(T),8,9);}}
        Rod(F::Steel,.39,0,101,.71,0,101,18);break;
    case P::Sawmill:
        Bench(F::Steel,80);Axle(F::Steel,0,0,95,76,5);
        for(int J:{-1,1})Rod(F::Oak,-.84,J*.53,97,.64,J*.53,97,22);break;
    case P::PaintBooth:
        Frame(213);Block(F::Steel,0,.76,112,1.85,.16,207);Block(F::Cream,0,0,216,1.95,1.8,10);
        for(int I=-2;I<=2;++I)Block(F::Coal,I*.32,.63,129,.22,.04,80);
        Tank(.56,0,51,.37,.62,86,F::Maroon);Rod(F::Coal,.53,0,92,-.16,.22,143,5);break;
    case P::Kiln:
        Drum(F::Rust,0,0,58,1.78,1.70,116);Oval(F::Tobacco,0,0,116,1.77,1.7,57);
        Block(F::Coal,0,-.78,58,.68,.19,57);Rod(F::Steel,.38,.14,126,.38,.14,204,17);break;
    case P::PrintingPress:
        Bench(F::Coal,50);for(int I:{-1,1})Block(F::Steel,I*.59,0,90,.19,1.18,82);
        Rod(F::Coal,-.54,.27,106,.54,.27,106,34);Rod(F::Cream,-.55,-.28,103,.55,-.28,103,26);
        Block(F::White,0,-.49,75,1.20,.70,5);Axle(F::Brass,.68,-.50,83,48,6);break;
    case P::Sewing:
        Bench(F::Oak,78);Block(F::Coal,0,0,86,.88,.48,9);Block(F::Coal,.29,0,105,.22,.37,35);
        Block(F::Coal,.04,0,124,.72,.30,13);Rod(F::Steel,-.27,0,120,-.27,0,91,3);
        Axle(F::Brass,.40,-.09,121,21,5);Block(F::Cream,-.44,-.36,84,.64,.62,4);break;
    case P::Radio:case P::Dispatch:case P::Chart:
        Bench(Kind==P::Chart?F::Oak:F::Steel,81);
        if(Kind==P::Chart){Block(F::Cream,0,0,87,1.52,1.26,2.5);
            for(int I=-2;I<=2;++I)Rod(F::Teal,I*.25,-.51,89,I*.21+.09,.53,89,1.5);
            Rod(F::Brass,-.55,.40,91,.61,-.21,91,3);Oval(F::Brass,.56,.39,98,.20,.28,13);}
        else{Block(F::Coal,0,.29,112,1.55,.83,54);for(int I=-2;I<=2;++I){
                Block(Kind==P::Radio?F::BlueGlass:F::Cream,I*.27,-.15,123,.22,.05,15);Axle(F::Brass,I*.27,-.19,104,9,4);}
            if(Kind==P::Radio)Rod(F::Steel,.60,.40,136,.75,.43,212,3);
            else Block(F::Leather,-.37,-.50,91,.55,.25,12);}break;
    case P::Winch:case P::RopeReel:case P::CableDrum:
        Block(F::Steel,0,0,11,1.89,1.76,22);for(int I:{-1,1})Block(F::Steel,I*.70,0,48,.13,.94,74);
        Rod(F::Tobacco,-.62,0,70,.62,0,70,73);for(int I=-5;I<=5;++I)Rod(Kind==P::CableDrum?F::Coal:F::Oak,I*.105-.025,0,70,I*.105+.025,0,70,81);
        for(int I:{-1,1})Rod(Kind==P::Winch?F::Rust:F::Walnut,I*.62-.028,0,70,I*.62+.028,0,70,102);
        if(Kind==P::Winch)Block(F::Petrol,.67,.47,34,.42,.62,45);break;
    case P::Buoy:case P::Beacon:
        Drum(F::Steel,0,0,12,1.60,1.6,24);Oval(Kind==P::Buoy?F::Rust:F::Cream,0,0,49,1.58,1.55,77);
        for(int I:{-1,1})for(int J:{-1,1})Rod(F::Maroon,I*.47,J*.45,59,I*.22,J*.21,145,5);
        Drum(F::Brass,0,0,145,.59,.58,7);Drum(F::BlueGlass,0,0,162,.40,.39,31);
        Oval(F::Bulb,0,0,163,.18,.17,11);Oval(F::Rust,0,0,182,.52,.52,14);break;
    case P::Crane:
        Block(F::Steel,0,0,14,1.64,1.6,28);Drum(F::Rust,-.3,0,56,.64,.64,75);
        Block(Metal,-.3,0,108,.96,1.05,52);Block(F::BlueGlass,-.3,-.53,116,.71,.05,21);
        Rod(F::Tobacco,-.34,0,115,.78,0,244,15);Rod(F::Brass,-.6,0,128,.68,0,245,6);
        Rod(F::Coal,.76,0,241,.76,0,119,3);Oval(F::Brass,.76,0,111,.15,.14,18);break;
    case P::Capstan:
        Drum(F::Steel,0,0,13,1.66,1.73,26);Drum(F::Rust,0,0,58,1.02,1.24,69);
        Drum(F::Brass,0,0,99,1.40,1.55,19);for(int J=0;J<4;++J)Drum(F::Oak,0,0,37+J*11.,1.13,1.31,5);break;
    case P::LobsterPots:
        for(int I:{-1,1}){double U=I*.43;Block(F::Oak,U,0,9,.81,1.62,14);
            for(int J=-3;J<=3;++J){double V=J*.21;Rod(F::Walnut,U-.36,V,16,U-.19,V,68,4);Rod(F::Walnut,U-.19,V,68,U+.27,V,68,4);Rod(F::Walnut,U+.27,V,68,U+.37,V,16,4);}
            for(double H:{25.,49.})Rod(F::Tobacco,U-.29,-.73,H,U-.29,.73,H,3);}
        break;
    case P::Liferaft:
        Oval(F::Rust,0,0,32,1.87,1.77,49);Oval(F::Coal,0,0,48,1.43,1.21,27);
        Rod(F::Rust,-.56,.4,44,-.36,0,89,7);Rod(F::Rust,-.36,0,89,-.14,-.41,44,7);
        Block(F::Cream,.43,0,45,.37,.55,15);break;
    case P::Propeller:case P::Rudder:
        Block(F::DarkWood,0,0,10,1.84,1.69,20);
        if(Kind==P::Propeller){
            Axle(F::Brass,0,0,82,32,41);for(int I=0;I<4;++I){double T=I*PI*.5+.34;
                const FVector A0=At(0,0,82),A1=At(.82*FMath::Cos(T),.18,82+71*FMath::Sin(T));
                Shape(Ball,F::Brass,(A0+A1)*.5,{(A1-A0).Size(),17*Scale,31*Scale},FRotationMatrix::MakeFromX(A1-A0).Rotator());}}
        else{Rod(F::Steel,-.37,0,19,-.37,0,174,13);Block(F::Petrol,.12,0,92,1.16,.41,114);
            for(int I=0;I<3;++I)Block(F::Steel,.02,-.22,53+38*I,.91,.06,6);}break;
    case P::DiverSuit:
        Drum(F::Walnut,0,0,9,1.7,1.65,18);for(int I:{-1,1}){Oval(F::Coal,I*.29,-.14,30,.51,.70,23);
            Oval(F::Tobacco,I*.24,0,63,.47,.49,68);Oval(F::Tobacco,I*.57,0,102,.27,.38,58);}
        Oval(F::Leather,0,0,112,.96,.70,68);Oval(F::Brass,0,0,165,.93,.87,45);
        Axle(F::Coal,0,-.37,165,26,8);Axle(F::BlueGlass,0,-.41,165,20,8);break;
    case P::Bench:Bench(F::Oak,43);Block(F::Walnut,0,.68,72,1.9,.14,49);break;
    case P::Barrel:
        for(int I:{-1,1}){Tank(I*.43,0,48,.83,1.43,91,F::Walnut);
            for(double H:{28.,71.,91.})Drum(F::Steel,I*.43,0,H,.86,1.46,4);}break;
    case P::Engine:
        Block(F::Steel,0,0,15,1.86,1.59,30);Block(F::Petrol,0,0,58,1.67,1.14,63);
        for(int I=-2;I<=2;++I){Block(F::Rust,I*.29,0,105,.21,1.14,44);Rod(F::Steel,I*.29,-.47,124,I*.29,-.47,151,9);}
        Rod(F::Coal,-.62,-.47,151,.62,-.47,151,10);Axle(F::Steel,.68,-.53,54,48,10);break;
    case P::SailFrame:
        Frame(236);Block(F::Walnut,0,0,235,1.82,1.68,8);
        for(int K=0;K<6;++K){double T=K/6.;Block(F::Cream,-.61+T*.73,.20,142-T*47,(1.-T)*.23+.17,.09,145-T*81);}
        Rod(F::Oak,-.75,.24,45,.81,.24,45,8);break;
    case P::FerryBell:
        for(int I:{-1,1})Block(F::Walnut,I*.73,0,90,.12,.41,180);Block(F::Walnut,0,0,179,1.69,.45,15);
        Rod(F::Brass,0,0,173,0,0,139,5);Oval(F::Brass,0,0,119,.76,1.10,68);
        Drum(F::Brass,0,0,93,.84,1.27,12);Oval(F::Coal,0,0,83,.15,.19,15);break;
    case P::WaterTower:
        for(int I:{-1,1})for(int J:{-1,1}){Rod(F::DarkWood,I*.85,J*.80,0,I*.59,J*.55,163,13);
            Rod(F::Walnut,I*.80,J*.77,24,-I*.57,J*.56,157,6);}
        Drum(F::Oak,0,0,193,1.48,1.48,86);for(double H:{156.,192.,229.})Drum(F::Steel,0,0,H,1.52,1.52,5);
        Oval(F::Steel,0,0,239,1.6,1.59,22);break;
    case P::Compass:
        Drum(F::Walnut,0,0,46,.72,.72,92);Oval(F::Brass,0,0,108,1.45,1.45,49);
        Drum(F::Cream,0,0,124,1.15,1.15,8);Rod(F::Maroon,-.38,-.36,130,.38,.36,130,5);
        for(int J=0;J<8;++J){double T=PI*J/4.;Rod(F::Coal,.44*FMath::Cos(T),.44*FMath::Sin(T),130,.52*FMath::Cos(T),.52*FMath::Sin(T),130,3);}break;
    }
}
