// Geometry uses the fixture's oriented footprint. Front faces the customer aisle (-Y).
    case P::CoffeeCart:
        Wheels(16,31);Block(F::Walnut,0,0,58,1.84,1.66,71);Block(F::Brass,0,0,95,1.95,1.77,5);
        Block(F::Cream,-.14,.23,116,.76,.70,40);Block(F::Steel,-.14,-.10,119,.70,.10,23);
        for(int I:{-1,1}){
            Rod(F::Steel,-.14+I*.20,-.18,120,-.14+I*.20,-.25,108,4);
            Drum(F::White,-.14+I*.20,-.16,102,.16,.28,11);
            Block(F::Oak,.86*I,.66,152,.06,.12,109);}
        Block(F::Jade,0,0,207,1.98,1.85,8);Block(F::Cream,0,-.88,196,1.98,.07,17);
        Drum(F::Coal,.52,.28,116,.30,.50,37);Oval(F::Tobacco,.52,.28,142,.32,.49,25);
        Text(TEXT("ESPRESSO"),0,-.845,60,12,Ink);break;
    case P::RecordCrates:
    case P::BookStall:{
        const bool Books=Kind==P::BookStall;
        Bench(F::Walnut,47);
        const F Sleeves[]={F::Maroon,F::Cream,F::Petrol,F::Tobacco,F::Jade,F::Dust};
        for(int Bin=0;Bin<3;++Bin){
            const double U=(Bin-1)*.60;
            Block(F::Oak,U,.04,61,.58,1.40,26);
            for(int I=0;I<8;++I){
                const double V=-.51+I*.15,H=(Books?83.:77.)+((Bin*7+I*3)%5)*2.;
                Block(Sleeves[(Bin*11+I)%6],U,V,H,Books?.42:.48,.075,Books?34.:28.);
                if(!Books && I==0)Block(F::Brass,U,V-.04,H,.13,.025,9);}
            Block(F::Coal,U,-.68,63,.42,.035,10);}
        break;}
    case P::ClothingRail:{
        for(int Side:{-1,1}){
            Block(F::Coal,Side*.82,0,4,.13,1.78,8);
            Rod(F::Steel,Side*.82,0,7,Side*.82,0,161,5);}
        Rod(F::Brass,-.88,0,161,.88,0,161,5);
        const F Cloth[]={F::Dust,F::Maroon,F::Jade,F::Oak,F::Cream,F::BlueGlass};
        for(int I=0;I<10;++I){
            const double U=-.69+I*.152,H=81.+((I*7)%4)*6.;
            Rod(F::Brass,U,0,160,U,-.32,143,2);
            Rod(F::Brass,U,-.32,143,U,.32,143,2);
            Block(Cloth[I%6],U,.02,(H+139.)*.5,.105,.71,139.-H);
            Oval(Cloth[I%6],U,0,137,.12,.98,22);}
        break;}
    case P::SneakerDisplay:
        for(int I=0;I<3;++I){
            const double V=I*.53-.56,H=21.+I*33.;
            Block(F::Cream,0,V,H*.5,1.83,.54,H);Block(F::Petrol,0,V,H+2,1.86,.56,4);
            for(int J=-1;J<=1;++J){
                const double U=J*.55;const F Leather=(I+J==1)?F::Rust:(J?F::BlueGlass:F::Jade);
                Oval(F::White,U,V,H+6,.39,.28,6);Oval(Leather,U-.025,V,H+12,.34,.30,12);
                Oval(Leather,U+.11,V,H+18,.14,.28,16);
                for(int L=0;L<3;++L)Block(F::Cream,U-.05+L*.044,V,H+17,.013,.21,2);}
        }break;
    case P::CycleRack:{
        for(int J:{-1,0,1}){
            const double U=.60*J,V=J%2?.18:-.16;
            for(int Side:{-1,1}){
                const double W=U+Side*.18;
                for(int I=0;I<12;++I){
                    const double T=I*PI/6.,E=(I+1)*PI/6.;
                    Rod(F::Coal,W+.15*FMath::Cos(T),V,23.+21*FMath::Sin(T),W+.15*FMath::Cos(E),V,23.+21*FMath::Sin(E),4);
                    if(!(I%3))Rod(F::Steel,W,V,23,W+.15*FMath::Cos(T),V,23.+21*FMath::Sin(T),1.4);}
                Rod(F::Steel,U+Side*.25,V+.32,1,U+Side*.25,V+.32,41,5);}
            Rod(F::Steel,U-.25,V+.32,41,U+.25,V+.32,41,5);
            Rod(F::Rust,U-.18,V,23,U-.065,V,54,4);Rod(F::Rust,U-.065,V,54,U+.13,V,49,4);
            Rod(F::Rust,U+.13,V,49,U,V,24,4);Rod(F::Rust,U,V,24,U-.18,V,23,4);Rod(F::Steel,U+.18,V,23,U+.11,V,65,4);
            Block(F::Coal,U-.065,V,57,.12,.20,5);Rod(F::Coal,U+.11,V-.24,65,U+.11,V+.24,65,4);}
        break;}
    case P::FruitCart:
    case P::GardenBarrow:{
        const bool Plants=Kind==P::GardenBarrow;
        Wheels(21,39);Block(F::Walnut,0,.02,56,1.77,1.57,25);
        for(int X0=-1;X0<=1;++X0)for(int J:{-1,1}){
            const double U=X0*.57,V=J*.40;
            Block(Plants?F::Rust:F::Oak,U,V,71,.54,.77,12);
            for(int I=-1;I<=1;++I)for(int K:{-1,1}){
                const double Q=U+I*.15,Y0=V+K*.15;
                Oval(Plants?F::Jade:(J<0?F::Rust:I==1?F::Jade:F::Brass),Q,Y0,80,.16,.24,Plants?19.:12.);
                if(Plants){Rod(F::Petrol,Q,Y0,83,Q+.03,Y0+.06,104,2);Oval(I?F::Cream:F::Maroon,Q+.03,Y0+.06,105,.14,.21,11);}}}
        for(int Side:{-1,1})Rod(F::Steel,Side*.67,.59,58,Side*.67,.98,73,5);
        break;}
    case P::FoodVan:
        Wheels(26,48);Block(F::Coal,0,0,41,1.77,1.52,25);Block(F::Cream,-.19,0,107,1.50,1.63,108);
        Block(F::Jade,0,0,68,1.89,1.66,32);Block(F::Petrol,.73,0,106,.39,1.64,58);
        Block(F::BlueGlass,.73,-.823,112,.32,.022,33);Block(F::Cream,.74,0,141,.44,1.71,7);
        Block(F::Walnut,-.20,-.823,117,1.23,.035,54);Block(F::Steel,-.20,-.89,92,1.29,.18,6);
        for(int I=0;I<8;++I)Block(I%2?F::Cream:F::Rust,-.73+I*.151,-.86,147,.151,.27,9);
        for(int J:{-1,1}){
            Block(F::Brass,.932,J*.62,73,.023,.21,12);
            Block(F::Steel,-.95,J*.56,69,.033,.16,9);}
        Block(F::Steel,-.3,0,167,.48,.55,12);break;
    case P::GelatoCase:
        Block(F::Cream,0,0,40,1.84,1.67,80);Block(F::Rust,0,-.84,37,1.75,.03,11);
        Block(F::Steel,0,0,83,1.91,1.73,6);
        for(int I=-2;I<=2;++I){const F Flavours[]={F::Cream,F::Tobacco,F::Dust,F::Rust,F::Jade};
            Oval(Flavours[I+2],I*.35,-.17,91,.31,1.12,19);}
        for(int J:{-1,1}){Rod(F::Brass,J*.88,-.79,83,J*.88,-.58,118,4);Rod(F::Brass,J*.88,-.58,118,J*.88,.66,121,4);}
        Rod(F::Brass,-.88,-.58,118,.88,-.58,118,4);Block(F::BlueGlass,0,.23,122,1.81,.89,4);
        Text(TEXT("GELATO"),0,-.86,49,10,Ink);break;
    case P::PopcornCart:
        Wheels(20,38);Block(F::Maroon,0,0,54,1.79,1.62,52);Block(F::Brass,0,0,83,1.85,1.68,6);
        Frame(159,.82,.67);Block(F::Maroon,0,0,163,1.92,1.76,12);
        Drum(F::Steel,0,.12,119,.69,.81,18);Rod(F::Steel,0,.12,131,0,.12,158,4);
        for(int I=-3;I<=3;++I)for(int J=-1;J<=1;++J)Oval(I%2?F::Cream:F::Brass,I*.21,J*.35,90+((I+J+8)%3)*3,.31,.41,12);
        Text(TEXT("POPCORN"),0,-.822,54,11,Ink);break;
    case P::RideRocket:
        Drum(F::Jade,0,0,11,1.67,1.52,22);Block(F::Steel,0,0,36,.28,.44,32);
        Oval(F::Cream,0,0,77,1.77,1.01,52);Oval(F::BlueGlass,-.14,0,102,.69,.76,40);
        for(int S:{-1,1}){Oval(F::Rust,-.42,S*.52,61,.78,.37,22);Oval(F::Brass,.31,S*.46,85,.21,.055,13);}
        Oval(F::Rust,-.80,0,83,.28,.83,53);break;
    case P::PrizeMachine:
        Block(F::Petrol,0,0,48,1.83,1.62,96);Block(F::Coal,0,.68,134,1.79,.21,79);
        Frame(181,.86,.73);Block(F::Jade,0,0,183,1.91,1.71,16);
        Block(F::Maroon,-.16,-.82,58,.95,.04,35);Block(F::Steel,.47,-.84,77,.35,.07,19);
        Rod(F::Coal,.22,0,174,.22,0,129,3);for(int I:{-1,1})Rod(F::Steel,.22,0,129,.22+I*.13,0,119,3);
        for(int X0=-1;X0<=1;++X0)for(int J:{-1,1}){
            const double U=X0*.51,V=J*.34;const F Hue=J==X0?F::Rust:X0?F::Cream:F::Jade;
            Oval(Hue,U,V,106,.45,.44,29);Oval(Hue,U-.12,V,119,.13,.14,13);Oval(Hue,U+.12,V,119,.13,.14,13);}
        break;
    case P::Aquarium:
        Block(F::Petrol,0,0,42,1.93,1.76,84);Block(F::BlueGlass,0,.07,133,1.82,1.55,98);
        for(int S:{-1,1}){
            Block(F::Brass,0,S*.79,85,1.88,.05,4);Block(F::Brass,0,S*.79,181,1.88,.05,4);
            for(int I=-3;I<=3;++I){
                const double U=I*.232,H=118.+((I+4)*13%45);const F Hue=I%2?F::Brass:F::Cream;
                Oval(Hue,U,S*.792,H,.17,.030,9);Oval(Hue,U+.102,S*.793,H,.07,.031,13);
                Rod(F::Jade,U+.055,S*.794,88,U+.07,S*.794,113.+((I+4)*9%30),3);}
            Block(F::Petrol,S*.90,0,133,.05,1.65,97);}
        Block(F::Steel,0,0,186,1.95,1.78,9);break;
    case P::FragranceCounter:
        Block(F::Maroon,0,0,46,1.80,1.49,92);Block(F::Brass,0,0,94,1.91,1.65,5);
        for(int I=-3;I<=3;++I)for(int J:{-1,1}){
            const double U=I*.235,V=J*.36,H=11.+((I+5)*3+J)%11;
            Block(J<0?F::BlueGlass:(I%2?F::Dust:F::Jade),U,V,98+H*.5,.12,.19,H);
            Drum(F::Brass,U,V,101.+H,.064,.086,6);}
        break;
    case P::NeonSculpture:{
        Drum(F::Coal,0,0,17,1.71,1.69,34);
        for(int Side:{-1,1})for(int I=0;I<15;++I){
            const double Angle=I*PI/10.+Side*PI*.5,NextAngle=(I+1)*PI/10.+Side*PI*.5;
            const auto Bend=[&](double T,int K){return At(.69*FMath::Cos(T),.50*FMath::Sin(T),36.+K*12.);};
            Pipe(Side>0?F::Brass:F::Jade,Bend(Angle,I),Bend(NextAngle,I+1),12*Scale);
            if(I%3==0)Pipe(F::Moon,Bend(Angle,I),FMath::Lerp(Bend(Angle,I),Bend(NextAngle,I+1),.32),13*Scale);}
        break;}
    case P::ClockPavilion:
        Drum(F::Dust,0,0,11,1.92,1.92,22);Block(F::Petrol,0,0,104,.92,.93,164);Block(F::Cream,0,0,204,1.47,1.47,64);
        for(int Side:{-1,1}){
            Axle(F::Brass,0,Side*.75,203,55,4);Axle(F::Cream,0,Side*.79,203,48,3);
            Rod(F::Coal,0,Side*.83,203,.22,Side*.83,210,4);Rod(F::Coal,0,Side*.83,203,-.04,Side*.83,222,3);}
        Block(F::Petrol,0,0,240,1.65,1.65,9);Oval(F::Brass,0,0,244,1.36,1.36,41);
        Drum(F::Steel,0,0,273,.06,.06,43);break;
    case P::Carousel:{
        Drum(F::Maroon,0,0,9,1.93,1.93,18);Drum(F::Oak,0,0,20,1.91,1.91,6);
        Drum(F::Cream,0,0,107,.40,.40,170);
        for(int I=0;I<8;++I){
            const double Angle=I*PI/4.,U=.70*FMath::Cos(Angle),V=.70*FMath::Sin(Angle);
            Rod(F::Brass,U,V,21,U,V,189,4);Oval(I%2?F::Cream:F::Tobacco,U,V,87,.34,.13,23);
            Oval(F::Cream,U+.12,V,99,.10,.11,19);
            for(double K:{-.09,.09})Rod(F::Oak,U+K,V,81,U+K-.045,V,65,4);
            Rod(I%2?F::Rust:F::Cream,U*1.34,V*1.34,185,0,0,221,14);}
        Drum(F::Maroon,0,0,185,1.95,1.95,10);Oval(F::Rust,0,0,190,1.93,1.93,62);
        Drum(F::Brass,0,0,229,.07,.07,20);
        break;}
    case P::BandShell:
        Block(F::Walnut,0,0,14,1.94,1.86,28);
        for(int Arc=0;Arc<3;++Arc)for(int I=0;I<14;++I){
            const double Angle=I*PI/14.,NextAngle=(I+1)*PI/14.,V=-.36+Arc*.58;
            const auto Ring=[&](double T){return At(.91*FMath::Cos(T),V,30.+170*FMath::Sin(T));};
            Pipe(Arc==1?F::Brass:F::Cream,Ring(Angle),Ring(NextAngle),8.*Scale);
            if(I%2==0 && Arc<2)Rod(F::Steel,.91*FMath::Cos(Angle),V,30.+170*FMath::Sin(Angle),.91*FMath::Cos(Angle),V+.58,30.+170*FMath::Sin(Angle),4);}
        Block(F::Coal,0,.84,86,1.26,.05,110);
        Rod(F::Steel,-.18,-.26,29,-.18,-.26,117,3);Oval(F::Coal,-.16,-.26,118,.08,.07,5);break;
    case P::ShadeSail:
        for(int I:{-1,1})for(int J:{-1,1}){
            const double H=I==J?227.:180.;
            Rod(F::Oak,I*.86,J*.81,0,I*.86,J*.81,H,8);
            Rod(F::Brass,I*.86,J*.81,H,I*.80,J*.74,H-4.,3);}
        for(int I=0;I<16;++I){
            const double U=-.80+I*.105;
            const FVector Far=At(U,.74,200.+U*22.),Near=At(U,-.74,200.-U*22.);
            const FVector Span=Far-Near;
            Box(I%4<2?F::Cream:F::Jade,(Far+Near)*.5,{Span.Size(),.106*A,2.},FRotationMatrix::MakeFromX(Span).Rotator());}
        Bench(F::Oak,42);break;
    case P::Foosball:
        Bench(F::Walnut,81);Block(F::Jade,0,0,87,1.86,1.60,7);
        for(int S:{-1,1}){Block(F::Oak,0,S*.79,96,1.93,.07,17);Block(F::Oak,S*.92,0,96,.06,1.59,17);}
        for(int I=-3;I<=3;++I){const double U=I*.235;
            Rod(F::Steel,U,-.97,98,U,.97,98,3);
            for(int J=-1;J<=1;++J)Block(I%2?F::Cream:F::Rust,U,J*.45,97,.09,.11,15);}
        break;
    case P::Bonsai:{
        Drum(F::Dust,0,0,23,1.83,1.71,46);Drum(F::DarkWood,0,0,48,1.65,1.53,6);
        Rod(F::Walnut,-.08,-.05,48,.09,.01,106,15);Rod(F::Walnut,.09,.01,106,-.06,.07,145,12);
        for(int I=0;I<5;++I){
            const double Angle=I*2.25,U=.52*FMath::Cos(Angle),V=.53*FMath::Sin(Angle),H=98.+I*12.;
            Rod(F::Walnut,.06,.01,H-11.,U,V,H,6);Oval(I%2?F::Petrol:F::Jade,U,V,H+8,.76,.71,23);}
        break;}
