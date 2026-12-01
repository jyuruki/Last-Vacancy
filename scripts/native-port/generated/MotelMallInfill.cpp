#include "MotelRoom.h"

void AMotelRoom::BuildMallInfill(const FBox2D& Site,double GradeZ,TArray<FBox2D>& Parcels)
{
    using F=EFinish;
    const FBox2D Inside=Site.ExpandBy(815.);
    constexpr double Cell=325.;
    const FVector2D Size=Inside.GetSize(),Origin=Inside.Min;
    const int NX=FMath::FloorToInt(Size.X/Cell),NY=FMath::FloorToInt(Size.Y/Cell);
    if(NX<2 || NY<2)return;
    const auto CenterOf=[&](int X,int Y){return Origin+FVector2D(X+.5,Y+.5)*Cell;};
    const auto Index=[&](int X,int Y){return X+Y*NX;};
    FRandomStream Rand(uint32(LayoutSeed)^0xc0815f39u);
    // These streets continue below the open flyovers and occupy the seams
    // between retail parcels. Break up the asphalt with curbs and lane paint.
    Box(F::TileAlt,FVector(Inside.GetCenter(),GradeZ-1.),{Size.X,Size.Y,4.});
    TArray<uint8> Used;Used.SetNumZeroed(NX*NY);
    const int Ox=Rand.RandRange(0,6),Oy=Rand.RandRange(0,7);
    for(int Axis=0;Axis<2;++Axis)
    {
        const int Length=Axis?NX:NY,Count=Axis?NY:NX;
        for(int I=0;I<Count;++I)
        {
            if((I+(Axis?Oy:Ox))%(Axis?9:10)!=0)continue;
            const auto Along=[&](double T,double Offset,double Z){
                const FVector2D P=Origin+(Axis?FVector2D(T,(I+.5)*Cell+Offset):FVector2D((I+.5)*Cell+Offset,T));
                return FVector(P,GradeZ+Z);};
            const auto Strip=[&](F K,double T,double Offset,double Z,double L,double W,double H){
                Box(K,Along(T,Offset,Z),Axis?FVector(L,W,H):FVector(W,L,H));};
            Strip(F::Dust,Length*Cell*.5,0,2.,Length*Cell,Cell,4.);
            Strip(F::Coal,Length*Cell*.5,0,4.5+Axis*.4,Length*Cell,226.,2.);
            for(int S:{-1,1})Strip(F::Cream,Length*Cell*.5,S*118.,6.,Length*Cell,6.,3.);
            for(double T=160;T<Length*Cell-60;T+=551.)Strip(F::Tile,T,0,6.8+Axis*.45,109.,4.4,1.);
            for(int J=0;J<Length;++J)Used[Axis?Index(J,I):Index(I,J)]=1;
        }
    }
    // Dilate the actual play geometry before placing solids. The mask includes
    // the service doors behind which the zombies wait, and the full width of
    // every sloping, widening, and overlapping passage.
    TArray<FBox2D> Exclusions=Parcels;
    const FVector2D Setback(FMotelLayout::IsOpenMallSeed(LayoutSeed)?450.:103.);
    for(const auto& R:Layout.Rooms){
        const FVector2D P(R.Center);Exclusions.Emplace(P-R.Half-Setback,P+R.Half+Setback);}
    for(const auto& E:Layout.Entrances)
    {
        const FVector2D P(E.Threshold),N(FMotelLayout::Normal(E.Side)),T(FMotelLayout::Tangent(E.Side));
        FBox2D Inlet(ForceInit);Inlet+=P-T*103.;Inlet+=P+T*103.;
        Inlet+=P+N*(E.Depth+34.)+T*(E.Hand*250.);Inlet+=P+N*(E.Depth+34.)-T*(E.Hand*108.);
        Exclusions.Add(Inlet);
    }
    for(const auto& P:Layout.Passages)for(int J=1;J<P.Path.Num();++J)
    {
        FBox2D Span(ForceInit);Span+=FVector2D(P.Path[J-1]);Span+=FVector2D(P.Path[J]);
        Exclusions.Add(Span.ExpandBy(FMath::Max(P.Widths[J],P.Widths[J-1])+84.));
        // A tiled concourse under each skywalk aligns with its overhead route.
        // Paired border stripes and transverse joints read at street level.
        const FVector Start(P.Path[J-1].X,P.Path[J-1].Y,GradeZ+9.),End(P.Path[J].X,P.Path[J].Y,GradeZ+9.);
        const FVector Dir=(End-Start).GetSafeNormal(),Across=FVector::CrossProduct(FVector::UpVector,Dir);
        const double Width=(P.Widths[J]+P.Widths[J-1])*.5+49.,Length=FVector::Dist(End,Start);
        const FRotator R=Dir.Rotation();const FVector U=FVector::UpVector;
        Box(F::Tile,(Start+End)*.5,{Length+3.,Width*2,3.},R);
        for(int S:{-1,1})Box(F::Petrol,(Start+End)*.5+Across*(S*(Width-21.))+U*2.,{Length+2.,12.,2.},R);
        const int Joints=FMath::Max(1,FMath::RoundToInt(Length/218.));
        for(int K=0;K<Joints;++K)Box(F::TileAlt,FMath::Lerp(Start,End,(K+.5)/Joints)+U*2.,{10.,Width*2-52,2.},R);
    }
    for(int Y=0;Y<NY;++Y)for(int X=0;X<NX;++X)
    {
        if(Used[Index(X,Y)])continue;
        const FVector2D Mid=CenterOf(X,Y),Half(Cell*.5,Cell*.5);
        const FBox2D Area(Mid-Half,Mid+Half);
        Used[Index(X,Y)]=Exclusions.ContainsByPredicate([&](const FBox2D& E){return Area.Intersect(E);});
    }
    const TCHAR* Names[]={TEXT("SOUTH COAST"),TEXT("PALM OPTICAL"),TEXT("FIVE & DIME"),TEXT("CAFÉ SERRA"),TEXT("ALTO AUDIO"),TEXT("PAPER MOON"),TEXT("DUNE HOME"),TEXT("CINEMA TWO"),TEXT("SILVER SCREEN"),TEXT("SUN CLUB")};
    const F Accent[]={F::Petrol,F::Maroon,F::Teal,F::Jade,F::Rust};
    const F Roofs[]={F::BlueGlass,F::Steel,F::Petrol,F::TileAlt,F::Jade};
    const auto Build=[&](int X,int Y,int W,int H)
    {
        const FVector2D Low=Origin+FVector2D(X,Y)*Cell,High=Low+FVector2D(W,H)*Cell,Mid=(Low+High)*.5;
        const FBox2D Lot(Low,High);Parcels.Add(Lot);
        const bool AlongX=W>=H;
        const double Yaw=(AlongX?0.:90.)+(Rand.RandRange(0,1)?180.:0.);
        const FRotator Rot(0,Yaw,0);
        const auto At=[&](double A,double D,double Z){return FVector(Mid,GradeZ)+Rot.RotateVector(FVector(A,D,Z));};
        const auto B=[&](F Finish,double A,double D,double Z,double L,double Depth,double Height){
            Box(Finish,At(A,D,Z),{L,Depth,Height},Rot);};
        const double Full=FMath::Max(W,H)*Cell,Across=FMath::Min(W,H)*Cell;
        const double L=Full-99.,D=Across-111.,A=L*.5,Q=D*.5;
        const int Style=Rand.RandRange(0,7);
        B(F::Tile,0,0,6,Full-7,Across-7,8);
        if(W*H<4 || (Style==6 && W*H<=16))
        {
            // A patterned square or a long pocket garden breaks the shop rows.
            B(F::Jade,0,0,11,Full-57,Across-64,4);
            B(F::TileAlt,0,0,14,Full-73,Across*.37,5);
            const int Beds=FMath::Max(1,FMath::FloorToInt(Full/400.));
            for(int K=0;K<Beds;++K)for(int S:{-1,1})
            {
                const double Z=Full*(double(K)+.5)/Beds-Full*.5,Y0=S*Across*.31;
                B(F::Cream,Z,Y0,29,Full/Beds-47,Across*.225,26);
                B(F::Petrol,Z,Y0,51,Full/Beds-59,Across*.225-9,24);
                Shape(Ball,F::Jade,At(Z,Y0,68),{Full/Beds*.64,Across*.20,84},Rot);
                if(K%2==0)B(F::Oak,Z,S*Across*.15,39,90,19,12);
            }
            return;
        }
        const int Floors=(W*H>=12 && Style==5)?2:1;
        const double Level=Rand.RandRange(289,373),Roof=Level*Floors;
        const F Band=Accent[Rand.RandRange(0,4)],Top=Roofs[Rand.RandRange(0,4)];
        B(F::Plaster,0,0,Roof*.5+10,L,D,Roof);
        B(F::Dust,0,0,23,L+6,D+6,24);
        const int Bays=FMath::Clamp(FMath::RoundToInt(L/465.),1,7);
        const double Bay=L/Bays;
        for(int J=0;J<Floors;++J)
        {
            const double Base=J*Level+10.;
            B(Band,0,Q+3.,Base+Level*.83,L,9,Level*.16);
            for(int K=0;K<Bays;++K)
            {
                const double U=-A+(K+.5)*Bay;
                B(F::BlueGlass,U,Q+5.,Base+Level*.42,Bay-22.,8,Level*.59);
                B(F::Steel,U+Bay*.19,Q+10,Base+Level*.42,5,6,Level*.59);
                B(F::Steel,U,Q+10,Base+Level*.56,Bay-22,6,4);
                if(K%2==0 && J==0)B(F::Steel,U,-Q-5.,Base+96,Bay*.56,9,163);
            }
        }
        const FVector Face=Rot.RotateVector(FVector::RightVector);
        if(Full>790.)Lettering(Names[Rand.RandRange(0,UE_ARRAY_COUNT(Names)-1)],At(0,Q+9,Level*.84+10),Face.Rotation().Yaw,31,FColor(243,220,168),.45);
        B(Band,0,Q+16,Level*.73,L+13,49,8);
        B(Top,0,0,Roof+16,L+19,D+18,22);
        if(Style<3 && D>330.)
        {
            // Parallel pitched lanterns, each with a glazed clerestory.
            const int Ridges=FMath::Clamp(FMath::RoundToInt(D/375.),1,4);const double Run=(D-62.)/Ridges;
            const double Rise=FMath::Min(116.,Run*.29),Angle=FMath::RadiansToDegrees(FMath::Atan2(Rise,Run));
            for(int J=0;J<Ridges;++J){
                const double U=-Q+31.+(J+.5)*Run;
                B(F::BlueGlass,0,U+Run*.46,Roof+25+Rise*.5,L-69,9,Rise);
                Box(Top,At(0,U,Roof+29+Rise*.5),{L-49,FMath::Sqrt(Run*Run+Rise*Rise),7},(Rot.Quaternion()*FRotator(0,0,-Angle).Quaternion()).Rotator());}
        }
        else
        {
            for(int S:{-1,1}){
                B(F::Cream,0,S*(Q-2),Roof+40,L+21,9,29);
                B(F::Cream,S*(A-2),0,Roof+40,9,D+19,29);}
            B(F::Steel,-A*.39,-Q*.38,Roof+53,L*.19,D*.24,56);
            B(F::Petrol,-A*.39,-Q*.38,Roof+84,L*.20,D*.25,7);
            B(F::BlueGlass,A*.29,0,Roof+40,L*.22,D*.36,21);
        }
        // Rear loading apron with bollards, dock lip and painted hazard lines.
        B(F::Dust,-A*.27,-Q-20,20,L*.44,48,25);
        for(int K=0;K<4;++K){
            const double U=-A*.57+K*L*.11;
            B(F::Brass,U,-Q-37,40,6,6,53);}
    };
    // Fill the biggest available sites first. Then fit smaller buildings and
    // planted islands along the irregular borders of the playable estate.
    const FIntPoint Footprints[]={{6,4},{5,3},{4,3},{3,2},{2,2},{3,1},{2,1}};
    for(auto Fp:Footprints)
    {
        const int ShiftX=Rand.RandRange(0,NX-1),ShiftY=Rand.RandRange(0,NY-1);
        for(int J=0;J<NY;++J)for(int I=0;I<NX;++I)
        {
            const int X=(I+ShiftX)%NX,Y=(J+ShiftY)%NY;
            if(Used[Index(X,Y)])continue;
            for(int Attempt=0;Attempt<2;++Attempt)
            {
                const bool Turn=(X+Y+Attempt)%2==0;
                const int W=Turn?Fp.X:Fp.Y,H=Turn?Fp.Y:Fp.X;
                if(X+W>NX || Y+H>NY)continue;
                bool Free=true;
                for(int B=0;B<H && Free;++B)for(int A=0;A<W;++A)if(Used[Index(X+A,Y+B)]){Free=false;break;}
                if(!Free)continue;
                for(int B=0;B<H;++B)for(int A=0;A<W;++A)Used[Index(X+A,Y+B)]=1;
                Build(X,Y,W,H);break;
            }
        }
    }
}
