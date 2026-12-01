#include "MotelRoom.h"



void AMotelRoom::BuildInterior(int32 Room)
{
    using F=EFinish;
    const auto& P=Interiors[Room];const auto& R=Layout.Rooms[Room];
    const bool Diner=P.Type==FMotelLayout::Diner, Garage=P.Type==FMotelLayout::Workshop;
    const bool Laundry=P.Type==FMotelLayout::Laundry;
    const F Panel=Diner?F::Maroon:Garage?F::Petrol:Laundry?F::Jade:F::Rust;
    const F Trim=Diner?F::Brass:F::Steel;
    const FVector OffsetBefore=BuildingAt,ScaleBefore=ArtScale;
    BuildingAt=FVector::ZeroVector;ArtScale=FVector::OneVector;
    const FVector Z(0,0,1);
    const auto B=[&](F C,FVector At,FVector Size,bool Block=false){Box(C,At,Size,FRotator::ZeroRotator,Block);};
    const auto Beam=[&](F C,FVector A,FVector E,double Thick,double High,bool Block=false)
    {
        const FVector Span=E-A;
        Box(C,(A+E)*.5,{Span.Size2D(),Thick,High},FRotator(0,Span.Rotation().Yaw,0),Block);
    };
    B(Garage?F::Dust:F::TileAlt,R.Center-Z*10,{2*R.Half.X,2*R.Half.Y,20},true);
    B(Garage?F::Steel:F::Walnut,R.Center+Z*(R.Height+6),{2*R.Half.X,2*R.Half.Y,12},true);
    const double H=P.Platforms.IsEmpty()?R.Height:P.Platforms[0].Min.Z;
    const double DeckLen=FMath::Abs(FVector::DotProduct(P.DeckMax-P.DeckMin,P.Axis));
    const double DeckWidth=FMath::Abs(FVector::DotProduct(P.DeckMax-P.DeckMin,P.Out));
    const FVector DC=(P.DeckMin+P.DeckMax)*.5,InEdge=DC-P.Out*(DeckWidth*.5),Rear=DC+P.Out*(DeckWidth*.5-3.);
    const FVector LookCenter=(P.LookoutMin+P.LookoutMax)*.5;
    const double LookHalf=FMath::Abs(FVector::DotProduct(P.LookoutMax-P.LookoutMin,P.Axis))*.5;
    const double Projection=FMath::Abs(FVector::DotProduct(P.LookoutMax-P.LookoutMin,P.Out))-10.;
    const FVector Neck=InEdge+P.Axis*FVector::DotProduct(LookCenter-InEdge,P.Axis),Tip=Neck-P.Out*Projection;
    const FRotator Direction(0,P.Axis.Rotation().Yaw,0);
    // The route rectangles deliberately overlap at turns. Partition their union
    // before drawing the floor; every visible point belongs to one panel.
    TArray<FBox2D> Panels;
    for(const auto& Platform:P.Platforms)
    {
        TArray<FBox2D> Pending={FBox2D(FVector2D(Platform.Min),FVector2D(Platform.Max))};
        for(const auto& Existing:Panels)
        {
            TArray<FBox2D> Remainder;
            for(const FBox2D& Area:Pending)
            {
                const FVector2D Low=FVector2D::Max(Area.Min,Existing.Min),High=FVector2D::Min(Area.Max,Existing.Max);
                if(Low.X>=High.X || Low.Y>=High.Y){Remainder.Add(Area);continue;}
                const auto Piece=[&](FVector2D Min,FVector2D Max){if(Max.X>Min.X && Max.Y>Min.Y)Remainder.Emplace(Min,Max);};
                Piece(Area.Min,{Low.X,Area.Max.Y});Piece({High.X,Area.Min.Y},Area.Max);
                Piece({Low.X,Area.Min.Y},{High.X,Low.Y});Piece({Low.X,High.Y},{High.X,Area.Max.Y});
            }
            Pending=MoveTemp(Remainder);
        }
        Panels.Append(Pending);
    }
    for(const FBox2D& PanelArea:Panels)
    {
        const FVector Center(PanelArea.GetCenter(),H),Size(PanelArea.GetSize(),0);
        B(Laundry?F::TileAlt:F::Steel,Center-Z*8.,{Size.X,Size.Y,16},true);
        if(!P.IsDistinct())continue;
        const bool LongX=Size.X>=Size.Y;
        const FVector Along=LongX?FVector::ForwardVector:FVector::RightVector,Across(-Along.Y,Along.X,0);
        const double Length=FMath::Max(Size.X,Size.Y),Width=FMath::Min(Size.X,Size.Y);
        for(double u=-Length*.5+17.;u<Length*.5-6.;u+=Laundry?112.:69.)
        {
            Beam(Trim,Center+Along*u-Across*(Width*.5-5)-Z*19.,Center+Along*u+Across*(Width*.5-5)-Z*19.,7,9);
            if(!Laundry)Beam(F::Coal,Center+Along*u-Across*(Width*.5-6.)+Z*.6,Center+Along*u+Across*(Width*.5-6.)+Z*.6,3.,1.4);
        }
    }
    if(!P.IsDistinct())
    {
        for(double u=-DeckLen*.5+12.;u<=DeckLen*.5;u+=112.)
            Beam(F::Steel,Rear+P.Axis*u-Z*22,InEdge+P.Axis*u-Z*22,8,10);
        for(double u=-LookHalf+12;u<LookHalf;u+=78.)
            Beam(Trim,Neck+P.Axis*u-Z*22,Tip+P.Axis*u-Z*22,8,10);
        for(int side:{-1,1})
        {
            const FVector Light=DC+P.Axis*(side*DeckLen*.30)-Z*24.;
            Box(F::Steel,Light,{92,23,6},Direction);Box(F::Bulb,Light-Z*3.4,{78,12,2},Direction);
            Lamp(Light-Z*23,FColor(194,219,220),91,434);
            const FVector Seat=Rear+P.Axis*(side*DeckLen*.34)-P.Out*12.;
            if(FMath::Abs(FVector::DotProduct(Seat-P.UpperStation,P.Axis))<172.)continue;
            Box(F::Petrol,Seat+Z*47,{121,25,94},Direction);
            for(int j=0;j<4;++j)Box(F::Steel,Seat-P.Out*14.+Z*(28+j*15),{93,4,3},Direction);
            Box(F::Dust,Seat+Z*96,{124,28,5},Direction);
        }
    }
    else for(int index=0;index<P.Platforms.Num();++index)
    {
        const auto& V=P.Platforms[index];
        const FVector Size=V.Max-V.Min,Center=(V.Max+V.Min)*.5;
        const bool LongX=Size.X>=Size.Y;
        const FVector Along=LongX?FVector::ForwardVector:FVector::RightVector,Across(-Along.Y,Along.X,0);
        const double Length=FMath::Max(Size.X,Size.Y),Width=FMath::Min(Size.X,Size.Y);
        if(Laundry || index%2==0)
        {
            B(Trim,Center-Z*25.,{84,23,5});B(F::Bulb,Center-Z*29.,{72,14,3});
            Lamp(Center-Z*39.,Laundry?FColor(224,216,180):FColor(151,197,209),112,575);
        }
        // Carry the steel bridge from the roof trusses while the sorting floor stays clear underneath.
        if(!Laundry && index%2==0)for(int side:{-1,1})
        {
            const FVector Rod=Center+Across*(side*(Width*.5-5.))+Along*(Length*.21);
            Pipe(F::Steel,Rod-Z*19.,FVector(Rod.X,Rod.Y,R.Height-2.),5.);
            B(F::Rust,Rod+Z*8.,{20,20,10});B(F::Coal,FVector(Rod.X,Rod.Y,R.Height-10.),{45,45,15});
        }
        if(Laundry)
        {
            const FVector Shelf=Center+P.Out*(FMath::Abs(FVector::DotProduct(Size,P.Out))*.5-21.);
            for(int side:{-1,1})
            {
                const FVector Rack=Shelf+P.Axis*(side*(FMath::Abs(FVector::DotProduct(Size,P.Axis))*.5-100.));
                for(int end:{-1,1})B(F::Steel,Rack+P.Axis*(end*63.)+Z*78.,{4,4,156});
                for(int row=0;row<4;++row)
                {
                    Box(F::Jade,Rack+Z*(13.+row*39.),{132,35,4},Direction);
                    for(int col=-1;col<=1;++col)for(int n=0;n<2+(row+1+col)%3;++n)
                        Box(row%2?F::Cream:F::White,Rack+P.Axis*(col*40.+n%2)+Z*(18.+row*39.+5.*n),{31,28,5},Direction);
                }
            }
        }
    }
    TArray<FVector> RaisedPosts;
    const auto Guard=[&](FVector From,FVector To,bool Staff=false)
    {
        if(FVector::Dist2D(From,To)<8.)return;
        const FVector Span=To-From,D=Span.GetSafeNormal2D(),Cross(-D.Y,D.X,0);
        const bool Ornate=Diner && !Staff;
        const F RailFinish=Staff?F::Steel:Diner || Garage?F::Brass:Trim;
        const double Spacing=Ornate?29.:Laundry?77.:Garage?102.:83.;
        const int Balusters=FMath::Max(1,FMath::CeilToInt(Span.Size2D()/Spacing));
        for(int k=0;k<=Balusters;++k)
        {
            const FVector At=FMath::Lerp(From,To,double(k)/Balusters);
            const double Wide=Ornate?4.5:7.;
            if(RaisedPosts.ContainsByPredicate([&](const FVector& Old){return Old.Equals(At,.2);}))continue;
            RaisedPosts.Add(At);B(RailFinish,At+Z*61.,{Wide,Wide,122});
            if(Ornate)Shape(Ball,F::Brass,At+Z*79.,{9,9,14});
        }
        if(!Ornate)for(double h:{43.,79.})Pipe(RailFinish,From+Z*h,To+Z*h,Laundry?3.:4.);
        Pipe(Ornate?F::Walnut:RailFinish,From+Z*123.,To+Z*123.,8.);
        // One vertical, bevel-capped guard. Individual bars and their end faces cannot
        // become movement bases when a character drops from a higher tread onto them.
        BuildGuardCollision(From,To,P.GuardEdges);
    };
    if(!P.IsDistinct())
    {
    for(int side:{-1,1})Guard(Neck+P.Axis*side*LookHalf,Tip+P.Axis*side*LookHalf);
    Guard(Tip-P.Axis*LookHalf,Tip+P.Axis*LookHalf);
    Beam(Panel,Tip-P.Axis*LookHalf-Z*13,Tip+P.Axis*LookHalf-Z*13,8,24);
    Beam(Trim,InEdge-P.Axis*DeckLen*.5-Z*5,InEdge+P.Axis*DeckLen*.5-Z*5,8,18);
    }
    else for(const auto& Edge:P.GuardEdges)
    {
        Guard(Edge.A,Edge.B);
        const FVector Inset=(Edge.B-Edge.A).GetSafeNormal2D()*4.6;
        if(FVector::Dist2D(Edge.A,Edge.B)>12.)Beam(Panel,Edge.A+Inset-Z*16.,Edge.B-Inset-Z*16.,9,18);
    }
    for(int i=0;i<P.Stairs.Num();++i)
    {
        const int side=i?1:-1;
        const auto& S=P.Stairs[i];
        const auto NearOuterWall=[&](FVector A,FVector B0)
        {
            if(P.IsDistinct())
                for(int n=0;n<4;++n)
                {
                    const FVector N=FMotelLayout::Normal(n),W=Layout.WallPoint(Room,n);
                    if(FMath::Max(FMath::Abs(FVector::DotProduct(W-A,N)),FMath::Abs(FVector::DotProduct(W-B0,N)))<25.)return true;
                }
            if(P.IsDistinct())return false;
            return FMath::Max(FVector::DotProduct(Rear-A,P.Out),FVector::DotProduct(Rear-B0,P.Out))<20.;
        };
        if(S.Turn)
        {
            const FVector C=S.Landing,L=S.EntryDir(),D=S.ExitDir();
            const double Half=S.Width*.5;
            B(F::TileAlt,{C.X,C.Y,C.Z*.5},{S.Width,S.Width,C.Z},true);
            for(int n=-2;n<=2;++n)Beam(F::Steel,C+D*n*28.-L*(Half-3.)+Z*.6,C+D*n*28.+L*(Half-3.)+Z*.6,3.,1.4);
            const FVector RearA=C+L*Half-D*Half,RearB=C+L*Half+D*Half;
            if(!NearOuterWall(RearA,RearB))Guard(RearA,RearB);
            Guard(C-D*Half-L*Half,C-D*Half+L*Half);
        }
        for(int leg=1;leg<S.Path.Num();++leg)
        {
            const FVector A=S.Path[leg-1],B0=S.Path[leg],Delta=B0-A;
            const FVector Dir=Delta.GetSafeNormal2D(),Across(-Dir.Y,Dir.X,0);
            const double Run=Delta.Size2D(),Rise=Delta.Z;
            if(S.Turn && FMath::IsNearlyZero(Rise))continue;
            const FRotator Facing(0,Dir.Rotation().Yaw,0);
            const double Wa=S.Breadth(A),Wb=S.Breadth(B0);
            if(S.Form==FMotelInterior::LoadingRamp)
            {
                const FRotator RampRot=Delta.Rotation();
                const FVector Normal=RampRot.RotateVector(Z);
                Box(F::Steel,(A+B0)*.5-Normal*5.,{Delta.Size(),Wa,10},RampRot,true);
                for(double m=20.;m<Run;m+=31.)
                {
                    const FVector At=FMath::Lerp(A,B0,m/Run);
                    Box(F::Coal,At+Normal*.7,{5,Wa-42,1.6},RampRot);
                }
                for(int edge:{-1,1})Box(F::Brass,(A+B0)*.5+Across*edge*(Wa*.5-12.)+Normal*.7,{Delta.Size()-2.,9,1.6},RampRot);
                // Prevent entry into the unloaded space below the service ramp.
                const int Supports=FMath::CeilToInt(Run/29.);
                for(int n=0;n<Supports;++n)
                {
                    const FVector At=FMath::Lerp(A,B0,(n+.5)/Supports);
                    const double Under=At.Z-20.;
                    if(Under>2.)Box(F::Petrol,{At.X,At.Y,Under*.5},{Run/Supports,Wa-8.,Under},Facing,true);
                }
            }
            else
            {
                const bool DiningStair=S.Form==FMotelInterior::SupperStair;
                const int Count=FMath::Max(1,FMath::CeilToInt(Rise/(DiningStair?12.8:14.5)));
                for(int k=0;k<Count;++k)
                {
                    const double t=(k+.5)/Count,Level=A.Z+Rise*(k+1)/Count,W=FMath::Lerp(Wa,Wb,t);
                    const FVector At=A+Dir*(Run*t);
                    const double Depth=Run/Count,StepRise=Rise/Count;
                    const FVector Top(At.X,At.Y,Level);
                    const FVector Front=Top-Dir*(Depth*.5);
                    // A single solid block supplies both the tread and its walking surface.
                    Box(DiningStair?F::Tile:F::Steel,{At.X,At.Y,Level*.5},{Depth,W,Level},Facing,true);
                    if(StepRise>4.)
                    {
                        const F Riser=DiningStair?F::Cream:Laundry?F::Jade:F::Coal;
                        Box(Riser,Front-Dir*.65-Z*(StepRise*.5),{1.4,W-1.2,StepRise-2.},Facing);
                    }
                    const double NoseWidth=FMath::Min(4.,Depth*.22);
                    const double ClearDepth=Depth-NoseWidth-5.;
                    const FVector StripCenter=Top+Dir*((NoseWidth+1.)*.5)+Z*.65;
                    if(ClearDepth>4.)
                    {
                        if(DiningStair)
                        {
                            Box(F::Maroon,StripCenter,{ClearDepth,W*.48,1.5},Facing);
                            for(int e:{-1,1})Box(F::Brass,StripCenter+Across*(e*(W*.24+3.)),{ClearDepth,2.6,1.5},Facing);
                        }
                        else if(!Laundry)
                            for(int n=-2;n<=2;++n)Box(F::Coal,StripCenter+Across*n*26.,{ClearDepth,3.3,1.5},Facing);
                    }
                    Box(Diner?F::Brass:Laundry?F::Cream:F::Brass,Front+Dir*(1.+NoseWidth*.5)+Z*.65,{NoseWidth,W-4.,1.5},Facing);
                }
            }
            for(int flank:{-1,1})
            {
                const FVector E0=A+Across*flank*(Wa*.5+2.),E1=B0+Across*flank*(Wb*.5+2.);
                const FVector String=E1-E0;
                Box(Diner?F::Oak:Garage?F::Rust:F::Steel,(E0+E1)*.5+Z,{String.Size(),7,14},String.Rotation());
                if(!NearOuterWall(E0,E1))Guard(E0,E1,side>0);
                else Pipe(Trim,E0+Z*96.-P.Out*8.,E1+Z*96.-P.Out*8.,5.);
            }
        }
        const FVector D=S.ExitDir(),Cross(-D.Y,D.X,0);
        const FVector End=S.Top+D*1.1-Z*H;
        const FRotator Facing(0,D.Rotation().Yaw,0);
        for(int e:{-1,1})
        {
            const FVector Leaf=End+Cross*e*(S.Width*.226);
            Box(Diner?F::Maroon:F::Petrol,Leaf+Z*(H*.43),{3.,S.Width*.43,H*.8},Facing);
            for(int v=0;v<6;++v)Box(F::Coal,Leaf+D*2.+Z*(H*.56+v*4.5),{2.,S.Width*.33,1.6},Facing);
            Box(Trim,Leaf+D*3.-Cross*e*23.+Z*92.,{4,3.5,14},Facing);
        }
        if(!P.IsDistinct())
        {
        const FVector OuterEnd=Rear+P.Axis*(side*DeckLen*.5),InnerEnd=InEdge+P.Axis*(side*DeckLen*.5);
        Guard(InnerEnd,S.Top-P.Out*(S.Width*.5+2.));
        if(FVector::DotProduct(Rear-S.Top,P.Out)>S.Width*.5+8.)Guard(S.Top+P.Out*(S.Width*.5+2.),OuterEnd);
        }
        if(!Garage && S.Form==FMotelInterior::SwitchgearStair)
        {
            // Path[1] is a real shared post at the first riser-to-landing joint.
            const FVector Joint=S.Path[1],Flank=Cross*(FVector::DotProduct(Cross,P.Origin-Joint)>=0.?1.:-1.);
            const FVector Post=Joint+Flank*(S.Breadth(Joint)*.5+2.);
            for(double h:{77.,96.})Box(F::Steel,Post+Z*h,{11.,10.,4.},Facing);
            const FVector Arm=Post+Flank*17.;
            Pipe(F::Steel,Post+Z*95.,Arm+Z*95.,4.);Pipe(F::Steel,Post+Z*77.,Arm+Z*95.,3.);
            Box(F::Rust,Arm+Z*99.,{21.,18.,6.},Facing);
            Box(F::Coal,Arm+Z*105.,{17.,14.,8.},Facing);
            Shape(Ball,F::Exit,Arm+Z*114.,{13.,13.,13.});
        }
        Lamp(S.Foot-P.Out*53.+Z*139.,Garage?FColor(233,152,85):FColor(239,193,145),53,435);
    }
    if(!P.IsDistinct())
    {
        Guard(InEdge-P.Axis*DeckLen*.5,Neck-P.Axis*LookHalf);
        Guard(Neck+P.Axis*LookHalf,InEdge+P.Axis*DeckLen*.5);
    }
    for(int k=0;k<P.Walls.Num();++k)
    {
        const auto& W=P.Walls[k];const FVector D=(W.B-W.A).GetSafeNormal2D(),Normal(-D.Y,D.X,0);
        const double Ht=W.Height,L=FVector::Dist2D(W.A,W.B);const FVector M=(W.A+W.B)*.5;
        const F Masonry=Diner?F::Plaster:Garage?F::Dust:Laundry?F::Cream:F::TileAlt;
        if(W.Style==3)
        {
            Beam(F::Cream,W.A+Z*56.,W.B+Z*56.,22,112,true);
            Beam(F::Steel,W.A+Z*111.,W.B+Z*111.,42,6);
            Beam(F::Plaster,W.A+Z*((Ht+220.)*.5),W.B+Z*((Ht+220.)*.5),20,Ht-220.,true);
            Beam(F::Maroon,W.A+Z*221.,W.B+Z*221.,29,14);
            for(double x=8.;x<L;x+=190.)
            {
                B(F::Steel,W.A+D*x+Z*166.,{5,5,110},true);
                Shape(Round,F::Bulb,W.A+D*x+Z*215.,{17,17,4});
            }
            Lamp(M+Normal*23.+Z*195.,FColor(255,201,137),98,405);continue;
        }
        const bool Clerestory=W.Style==2;
        const double BaseH=Clerestory?H-17.:Ht;
        Beam(Masonry,W.A+Z*(BaseH*.5),W.B+Z*(BaseH*.5),18,BaseH,true);
        if(Clerestory)
        {
            const int Bays=FMath::Max(1,FMath::CeilToInt(L/32.));
            for(int bay=0;bay<=Bays;++bay)
            {
                const FVector Bar=FMath::Lerp(W.A,W.B,double(bay)/Bays);
                const double Gauge=bay%4?3.:7.;
                B(Trim,Bar+Z*((Ht+BaseH)*.5),{Gauge,Gauge,Ht-BaseH},true);
            }
            for(double h=BaseH+73.;h<Ht-15.;h+=89.)
                Beam(Trim,W.A+Z*h,W.B+Z*h,5,3);
            Beam(Trim,W.A+Z*BaseH,W.B+Z*BaseH,20,6);
        }
        for(int Side:{-1,1})
        {
            const FVector C=Normal*Side;
            Beam(Panel,W.A+C*10+Z*45,W.B+C*10+Z*45,3,90);
            Beam(Trim,W.A+C*12+Z*91,W.B+C*12+Z*91,3,5);
            Beam(F::DarkWood,W.A+C*11+Z*5,W.B+C*11+Z*5,3,8);
            if(L>330. && (k+Side)%3==0)
            {
                const double Wide=FMath::Min(130.,L*.3);
                Beam(Trim,M-D*Wide+C*11+Z*178,M+D*Wide+C*11+Z*178,5,73);
                Beam(F::BlueGlass,M-D*(Wide-5)+C*15+Z*178,M+D*(Wide-5)+C*15+Z*178,3,62);
                for(double u=-Wide+17;u<Wide;u+=40.)B(F::Steel,M+D*u+C*18+Z*178,{3.2,3.2,60});
            }
        }
        Beam(Trim,W.A+Z*(Ht-4),W.B+Z*(Ht-4),22,8);
    }
    for(const auto& O:P.Openings)
    {
        if(!O.Framed)continue;
        const FVector Face=(P.Cells[O.B].Center-P.Cells[O.A].Center).GetSafeNormal2D();
        const FVector D=FMath::Abs(Face.X)>FMath::Abs(Face.Y)?FVector::RightVector:FVector::ForwardVector;
        const FVector Normal(-D.Y,D.X,0);
        const FVector Mid=O.Center;
        const double Lintel=248.;
        Beam(Diner?F::Plaster:Garage?F::Dust:Laundry?F::Cream:F::TileAlt,
            Mid-D*(O.Width*.5)+Z*((R.Height+Lintel)*.5),Mid+D*(O.Width*.5)+Z*((R.Height+Lintel)*.5),18,R.Height-Lintel,true);
        for(int Side:{-1,1})Beam(Trim,Mid+D*Side*(O.Width*.5+2)-Normal*10+Z*124,Mid+D*Side*(O.Width*.5+2)+Normal*10+Z*124,7,248);
        Beam(Panel,Mid-D*(O.Width*.5+6)+Z*255,Mid+D*(O.Width*.5+6)+Z*255,22,23);
    }
    const FColor Warm=Diner?FColor(255,191,129):Garage?FColor(246,184,106):FColor(202,214,182);
    for(int i=0;i<P.Cells.Num();++i)
    {
        const auto& Cell=P.Cells[i];const FVector G=Cell.Center;
        if(i>=P.Columns*P.Rows)continue;
        const FVector2D Size=Cell.Bounds.GetSize(),Mid=Cell.Bounds.GetCenter();
        B(Diner?(i%2?F::Tile:F::TileAlt):Garage?F::Dust:Laundry?F::TileAlt:F::Petrol,FVector(Mid,.45),{Size.X-5,Size.Y-5,.7});
        if(Diner)
        {
            const int NX=FMath::Max(1,FMath::FloorToInt(Size.X/98.)),NY=FMath::Max(1,FMath::FloorToInt(Size.Y/98.));
            const FVector2D Tile(Size.X/NX,Size.Y/NY);
            for(int x=0;x<NX;++x)for(int y=0;y<NY;++y)if((x+y+i)%2==0)
                B(F::Dust,FVector(Cell.Bounds.Min+Tile*FVector2D(x+.5,y+.5),.99),{Tile.X-3,Tile.Y-3,.8});
        }
        else
        {
            for(int k=-1;k<2;++k)
                Box(Garage?F::Brass:F::Tile,G+P.Axis*(k*43.)+P.Out*121+Z,{23,5,.6},FRotator(0,P.Axis.Rotation().Yaw-28,0));
        }
        const bool Upper=P.Platforms.ContainsByPredicate([&](const auto& V){return FBox2D(FVector2D(V.Min),FVector2D(V.Max)).IsInsideOrOn(FVector2D(G));});
        const double Hanging=Upper?R.Height-63.:Diner?305.:345.;
        const double Ceiling=R.Height-10.;
        if(Diner)
        {
            Pipe(F::Coal,G+Z*Ceiling,G+Z*(Hanging+8),2);
            Shape(Round,Panel,G+Z*(Hanging+6),{65,65,11});
            Shape(Round,F::Bulb,G+Z*(Hanging-.5),{47,47,2});
        }
        else
        {
            for(int Side:{-1,1})Pipe(F::Steel,G+P.Axis*Side*52.+Z*Ceiling,G+P.Axis*Side*52.+Z*Hanging,2.4);
            Beam(F::Steel,G-P.Axis*65.+Z*Hanging,G+P.Axis*65.+Z*Hanging,26,9);
            for(int Side:{-1,1})Beam(F::Bulb,G-P.Axis*60.+P.Out*Side*8.+Z*(Hanging-5),G+P.Axis*60.+P.Out*Side*8.+Z*(Hanging-5),5,3);
        }
        const double Span=FMath::Sqrt(Size.SizeSquared()*.25+FMath::Square(Hanging-45.));
        const bool Motel=R.Module!=FMotelLayout::Boarding;
        const float Candlepower=Motel?float(FMath::Max(195.,.00155*Span*Span)):(i%3?175.f:143.f);
        const float Radius=Motel?float(Span*1.72):float(FMath::Clamp(Size.Size()*.82,610.,1000.));
        Lamp(G+Z*(Hanging-21),i%3?Warm:FColor(169,208,214),Candlepower,Radius,i==2);
        if(i%3==1)GridLights.Add(Lamp(G+P.Out*67.+Z*218,FColor(245,216,164),0,620));
    }
    InteriorObjects(P);
    BuildingAt=OffsetBefore;ArtScale=ScaleBefore;
}
