#include "MotelRoom.h"
#include "MotelConcourseDesign.h"

void AMotelRoom::BuildPublicMallFurnishings(int Index)
{
    using K=EMallFurnishing;
    using F=EFinish;
    const auto& Area=Layout.Rooms[Index];
    const FVector Up=FVector::UpVector;
    if(Area.MallZone==6){
        const FVector D=Area.MallAlong,T=Area.MallAcross;
        const double U=FVector2D(D.GetAbs()).Dot(Area.Half);
        const double Station=Area.Center.Dot(D);
        const FRotator Axis=D.Rotation();
        // Across parcel boundaries the slats follow one surveyed stationing line.
        Box(F::Walnut,Area.Center+Up*1.4,{2.*U,426.,1.1},Axis);
        for(int S:{-1,1}){
            Box(F::Cream,Area.Center+T*(S*222.)+Up*1.4,{2.*U,18.,1.1},Axis);
            Box(F::Brass,Area.Center+T*(S*215.)+Up*2.15,{2.*U,2.,.5},Axis);
        }
        const int First=FMath::FloorToInt((Station-U)/26.);
        const int Last=FMath::CeilToInt((Station+U)/26.);
        for(int J=First;J<Last;++J){
            const double Start=FMath::Max(-U,J*26.-Station+1.),End=FMath::Min(U,(J+1)*26.-Station-.6);
            if(End<=Start)continue;
            Box(J%7?F::Oak:F::Walnut,Area.Center+D*((Start+End)*.5)+Up*2.13,{End-Start,424.,.6},Axis);
        }
    }
    for(const auto& Object:Interiors[Index].Fixtures)
    {
        if(Object.Model<uint8(K::SunFountain)){
            BuildDestinationProp(Object,Area.Height,false);
            continue;
        }
        const FVector O=Object.Center;
        const FRotator Rot(0,Object.Yaw,0);
        const FVector X=Rot.Vector(),Y(-X.Y,X.X,0);
        const auto P=[&](double U,double V,double Z){return O+X*U+Y*V+Up*Z;};
        const auto Block=[&](F M,double U,double V,double Z,double W,double D,double H,bool Solid=false){
            Box(M,P(U,V,Z),{W,D,H},Rot,Solid);
        };
        const auto Roundel=[&](F M,double U,double V,double Z,double W,double D,double H,bool Solid=false){
            Shape(Round,M,P(U,V,Z),{W,D,H},Rot,Solid);
        };
        const auto Rod=[&](F M,FVector A,FVector B,double W){Pipe(M,P(A.X,A.Y,A.Z),P(B.X,B.Y,B.Z),W);};
        const auto Sign=[&](const TCHAR* S,double U,double V,double H,double Size,FColor Ink){
            Lettering(S,P(U,V,H),(-Y).Rotation().Yaw,Size,Ink);
        };
        // Sheet-metal canopies need both a light underside and a folded edge.
        // Geometry is closed, so patrons also see a finished roof from upstairs.
        const auto FoldedPanels=[&](const TArray<FVector>& V,const TArray<int32>& Triangles,FColor Color)
        {
            TArray<FVector> Points,Normals;TArray<int32> Indices;TArray<FVector2D> UV;
            for(int I=0;I<Triangles.Num();I+=3){
                const FVector A=V[Triangles[I]],B=V[Triangles[I+1]],C=V[Triangles[I+2]];
                const FVector Normal=FVector::CrossProduct(C-A,B-A).GetSafeNormal();
                const int Base=Points.Num();
                Points.Append({A-O,B-O,C-O});Normals.Append({Normal,Normal,Normal});
                UV.Append({{0,0},{1,0},{.5,1}});Indices.Append({Base,Base+1,Base+2,Base+2,Base+1,Base});
            }
            if(!Points.Num())return;
            auto* Mesh=NewObject<UProceduralMeshComponent>(this);Mesh->SetupAttachment(RootComponent);
            Mesh->SetRelativeLocation(O);Mesh->SetMobility(EComponentMobility::Static);
            Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);Mesh->SetCanEverAffectNavigation(false);
            Mesh->CreateMeshSection_LinearColor(0,Points,Indices,Normals,UV,{},{},false);
            auto* Mat=UMaterialInstanceDynamic::Create(Surface,this);
            Mat->SetVectorParameterValue(TEXT("Color"),FLinearColor(Color));Mat->SetScalarParameterValue(TEXT("WeatherFamily"),0.f);
            Mesh->SetMaterial(0,Mat);AddInstanceComponent(Mesh);Mesh->RegisterComponent();
        };
        switch(K(Object.Model))
        {
        case K::SunFountain:
        {
            // A stone carpet and brass compass setts mark the water garden and its seating.
            Roundel(F::Walnut,0,0,1.48,1190.,786.,1.2);
            Roundel(F::Cream,0,0,2.04,1173.,769.,.65);
            Roundel(F::Jade,0,0,2.52,1124.,721.,.5);
            Roundel(F::Cream,0,0,2.93,1105.,703.,.5);
            Roundel(F::TileAlt,0,0,3.32,1070.,668.,.55);
            for(int J=0;J<48;++J){
                const double A=J*PI/24.,Co=FMath::Cos(A),Si=FMath::Sin(A);
                const FVector Start=P(537.*Co,336.*Si,3.72),End=P(560.*Co,358.*Si,3.72);
                Box(J%3?F::Dust:F::Brass,(Start+End)*.5,{(End-Start).Size(),J%3?1.6:5.,.55},(End-Start).Rotation());
            }
            Roundel(F::Walnut,0,0,12,476,284,24,true);
            Roundel(F::Cream,0,0,26,470,278,27,true);
            Roundel(F::Jade,0,0,40,453,262,4);
            Roundel(F::BlueGlass,0,0,42,437,246,2);
            // An elliptical limestone rim is split into individually jointed stones.
            for(int I=0;I<56;++I){
                const double A=2.*PI*I/56.,B=2.*PI*(I+1)/56.;
                const FVector Start=P(230.*FMath::Cos(A),134.*FMath::Sin(A),43.);
                const FVector End=P(230.*FMath::Cos(B),134.*FMath::Sin(B),43.);
                Box(F::Cream,(Start+End)*.5,{(End-Start).Size()-.75,13.,9.},(End-Start).Rotation());
            }
            Roundel(F::Petrol,0,0,57,71,65,33,true);
            // Three twisting bronze blades open toward the sun disk. Each blade
            // widens through its belly and narrows to a folded, reflective tip.
            for(int Leaf=0;Leaf<3;++Leaf){
                TArray<FVector> Vertices;TArray<int32> Tris;
                for(int J=0;J<=18;++J){
                    const double T=J/18.,A=Leaf*2*PI/3.+T*1.33;
                    const double Radius=9.+T*81.+30.*FMath::Sin(T*PI);
                    const double Width=4.+17.*FMath::Sin(T*PI);
                    const FVector Along=X*FMath::Cos(A)+Y*FMath::Sin(A),Across=Up.Cross(Along);
                    const FVector Mid=O+Along*Radius+Up*(71.+T*(218.+Leaf*12.));
                    Vertices.Append({Mid-Across*Width,Mid+Along*6.+Up*3.,Mid+Across*Width});
                    if(J){
                        const int I=(J-1)*3;
                        Tris.Append({I,I+3,I+1,I+1,I+3,I+4,I+1,I+4,I+2,I+2,I+4,I+5});
                    }
                }
                FoldedPanels(Vertices,Tris,Leaf%2?FColor(178,120,55):FColor(132,83,45));
            }
            for(int J=0;J<36;++J){
                const double A=J*2.*PI/36.,B=(J+1)*2.*PI/36.;
                Rod(F::Brass,{65.*FMath::Cos(A),0,220.+65.*FMath::Sin(A)},
                            {65.*FMath::Cos(B),0,220.+65.*FMath::Sin(B)},7.);
            }
            for(int I=0;I<8;++I){
                const double A=(I+.5)*PI*.25,Co=FMath::Cos(A),Si=FMath::Sin(A);
                FVector Last(180.*Co,96.*Si,44.);
                Roundel(F::Brass,Last.X,Last.Y,44,7,7,4);
                for(int J=1;J<=10;++J){
                    const double T=J/10.;
                    const FVector End((180.-111.*T)*Co,(96.-53.*T)*Si,44.+47.*FMath::Sin(T*PI));
                    Rod(F::BlueGlass,Last,End,3.5-1.3*T);Last=End;
                }
            }
            auto* Light=Lamp(O+Up*108.,FColor(163,222,218),94.,465.,false);Light->SetCastShadows(false);
            break;
        }
        case K::FountainBench:
        {
            for(int S:{-1,1}){
                Block(F::Steel,S*68.,0,20,8,42,40,true);
                Rod(F::Steel,{S*78.,16,26},{S*78.,22,80},5.);
                Rod(F::Steel,{S*78.,-17,48},{S*78.,-15,61},4.);
                Rod(F::Steel,{S*78.,-15,61},{S*78.,21,61},4.);
            }
            for(int J=0;J<5;++J)Block(F::Oak,0,J*8.-16.,44,190,6.8,6,true);
            for(int J=0;J<3;++J)Block(F::Walnut,0,18.+2.*J,60.+J*8.4,190,5,7);
            break;
        }
        case K::PalmBench:
        {
            Block(F::Plaster,0,0,19,292,82,38,true);
            Block(F::Cream,0,0,39,298,90,9,true);
            Block(F::DarkWood,0,0,44,251,53,3.);
            for(int S:{-1,1}){
                for(int N=0;N<3;++N)Block(F::Oak,S*(93.+N*14.),0,46,12,95,8,true);
                for(int G=0;G<9;++G){
                    const double U=S*(33.+(G%3)*11),V=(G/3-1)*13.;
                    const FVector Base=P(U,V,45.);
                    for(int L=-1;L<=1;++L){
                        const FVector Tip=Base+X*(L*4.)+Y*((G%3-1)*3.)+Up*(10.+(G+L+2)%4*4.);
                        const auto Line=Tip-Base;
                        Shape(Ball,(L+G)%3?F::Jade:F::Teal,(Base+Tip)*.5,{4,2.3,Line.Size()},FRotationMatrix::MakeFromZ(Line).Rotator());
                    }
                }
            }
            break;
        }
        case K::ArrivalClock:
        {
            Roundel(F::Plaster,0,0,12,93,93,24,true);Roundel(F::Steel,0,0,36,65,65,31,true);
            Roundel(F::Petrol,0,0,145,40,40,196,true);
            for(int J=0;J<9;++J){
                const double A=2.*PI*J/9.;Rod(F::Brass,{20.*FMath::Cos(A),20.*FMath::Sin(A),57.},
                        {20.*FMath::Cos(A),20.*FMath::Sin(A),235.},2.);
            }
            Roundel(F::Brass,0,0,245,53,53,8);Roundel(F::Petrol,0,0,255,34,34,24);
            for(int S:{-1,1}){
                const FVector Face=Y*S;
                const FRotator Disk=FRotationMatrix::MakeFromZ(Face).Rotator();
                Shape(Round,F::Petrol,P(0,S*8.,308),{91,91,16},Disk);
                Shape(Round,F::Brass,P(0,S*17.,308),{85,85,3},Disk);
                Shape(Round,F::Cream,P(0,S*19.,308),{79,79,2.5},Disk);
                for(int Tick=0;Tick<12;++Tick){
                    const double A=Tick*PI/6.;const FVector2D Dir(FMath::Sin(A),FMath::Cos(A));
                    Rod(F::DarkWood,{Dir.X*28.,S*21.,308.+Dir.Y*28.},{Dir.X*36.,S*21.,308.+Dir.Y*36.},Tick%3?1.4:2.75);
                }
                Rod(F::Coal,{0,S*22.,308},{-16.,S*22.,321},3.6);
                Rod(F::Coal,{0,S*22.,308},{17.,S*22.,331},2.3);
            }
            break;
        }
        case K::TicketOffice:
        {
            Block(F::Plaster,0,0,6,292,158,12,true);
            Block(F::Maroon,0,0,52,254,133,86,true);
            for(int S:{-1,1}){
                for(int J=-11;J<=11;++J)Block(F::Walnut,J*10.7,S*66.,51,3.2,3.9,69);
                Block(F::Brass,0,S*68.,85,257,6,3.);
                Block(F::Cream,0,S*70.,96,274,11,9,true);
            }
            for(int U:{-1,1})for(int V:{-1,1})Block(F::Brass,122.*U,63.*V,159,7,7,120,true);
            Block(F::Petrol,0,43.,151,239,5,103);
            for(int S:{-1,1}){
                Block(F::Rust,79.*S,-57,150,64,5,92);
                Block(F::Coal,79.*S,-60,150,57,2,84);
                Sign(S<0?TEXT("NIGHT FERRY"):TEXT("THE LAST SHOW"),79.*S,-62,161,6.5,FColor(255,223,163));
                Sign(S<0?TEXT("6:15    9:30"):TEXT("5:45    8:00"),79.*S,-62,141,5.8,FColor(212,185,143));
                Block(F::Steel,S*34.,-42.,104,30,24,14);
            }
            Block(F::Maroon,0,0,219,296,163,22,true);
            Block(F::Cream,0,0,233,292,160,7);
            Block(F::Brass,0,0,209,298,163,4);
            for(int S:{-1,1}){
                for(int J=-8;J<=8;++J)
                    Shape(Ball,F::Bulb,P(J*15.5,S*79,211),{3.5,3.5,3.5});
                Lettering(TEXT("T I C K E T S"),P(0,S*82.,221),(Y*S).Rotation().Yaw,11.,FColor(255,226,161));
            }
            break;
        }
        case K::ProduceStall:
        case K::FlowerStall:
        {
            const bool Floral=K(Object.Model)==K::FlowerStall;
            const F Cloth=Floral?F::Jade:F::Rust;
            for(int A:{-1,1})for(int B:{-1,1}){
                Block(F::Steel,145.*A,74.*B,2,11,11,4,true);
                Block(F::Steel,145.*A,74.*B,115,5,5,223,true);
            }
            Block(F::Oak,0,3,44,275,94,84,true);
            for(int S:{-1,1})for(int J=0;J<14;++J)
                Block(F::Walnut,J*20.4-133.,S*47.,45.,2.,4.,70.);
            Block(F::Cream,0,3,88,282,103,7,true);
            // A continuous ridgeline and alternating canvas panels identify the
            // weekly market from the public street. Each tent serves one trade.
            for(int J=0;J<10;++J){
                const double U=-137.25+J*30.5;const F Stripe=J%2?F::Cream:Cloth;
                for(int S:{-1,1}){
                    const FVector A=P(U,0,251),B=P(U,S*81.,221.);
                    Box(Stripe,(A+B)*.5,{30.6,(B-A).Size(),3.3},
                        FRotationMatrix::MakeFromXY(X,B-A).Rotator());
                    Block(Stripe,U,S*81.,214.,30.6,3.4,15.);
                }
            }
            for(int S:{-1,1})Rod(F::Steel,{-145.,S*74.,220.},{145.,S*74.,220.},4.);
            Block(Cloth,0,-46,57,145,4,27);
            Sign(Floral?TEXT("CUT FLOWERS"):TEXT("CITRUS GROWERS"),0,-49,57,11,FColor(255,242,209));
            for(int J=-2;J<=2;++J){
                const double U=51.*J;
                if(Floral){
                    Roundel(F::Steel,U,-4.,103,34,32,24);
                    for(int B=0;B<9;++B){
                        const double A=B*2.4+J;const double Reach=10.+B*.55;
                        const FVector Base(U,-4,114.),Tip(U+FMath::Cos(A)*Reach,-4+FMath::Sin(A)*Reach,123.+(B%4)*4.);
                        Rod(F::Jade,Base,Tip,1.5);
                        for(int Q=0;Q<4;++Q){
                            const double Phi=Q*PI*.5+A;
                            Shape(Ball,J<0?F::Cream:J==0?F::Maroon:F::Rust,
                                P(Tip.X+3*FMath::Cos(Phi),Tip.Y+3*FMath::Sin(Phi),Tip.Z),{5.8,5.8,3.5});
                        }
                    }
                }else{
                    Block(F::Walnut,U,-4,95,47,71,11);for(int S:{-1,1})Block(F::Oak,U+21*S,-4,101,3,72,14);
                    for(int B=0;B<12;++B){
                        const double V=-25.+(B/3)*14.;
                        Shape(Ball,J==1?F::Jade:J<0?F::Brass:F::Rust,P(U-13.+(B%3)*12.,V,104.+(B%2)*2.),{12,14,12});
                    }
                }
            }
            break;
        }
        case K::TerraceTable:
        {
            Roundel(F::Steel,0,0,4,51,51,8,true);Roundel(F::Petrol,0,0,38,11,11,67,true);
            Roundel(F::Cream,0,0,76,84,84,7,true);
            for(int S:{-1,1}){
                for(int V:{-1,1})for(int U:{-1,1})
                    Rod(F::Steel,{S*59.+U*14.,V*16.,2.},{S*58.+U*11.,V*13.,43.},3.);
                Block(F::Walnut,S*59.,0,46,33,39,6,true);
                for(int V:{-1,1})Rod(F::Brass,{S*73.,17.*V,42.},{S*79.,17.*V,79.},3.5);
                Block(F::Oak,S*77.,0,69,4,39,12);Block(F::Oak,S*79.,0,79.,4,38,7);
            }
            for(int S:{-1,1}){
                Roundel(F::Jade,S*21.,0,80.5,21,21,1.6);
                Roundel(F::Cream,S*21.,0,81.8,16.5,16.5,1.8);
                Roundel(F::Cream,S*18.,14.,85,6.3,6.3,8.);
            }
            Block(F::Walnut,0,0,85.,8.,3.,10.);
            break;
        }
        case K::DiningShade:
        {
            const double End=FVector2D(X.GetAbs()).Dot(Object.Half);
            const F Cloth=Area.MallZone==4?F::Jade:F::Rust;
            Block(F::Cream,0,0,1.6,End*2.+144.,405.,1.2);
            Block(F::TileAlt,0,0,2.47,End*2.+124.,385.,.7);
            for(int S:{-1,1}){
                Block(Cloth,0,S*177.,3.0,End*2.+108.,6.,.4);
                for(int T:{-1,1}){
                    Block(F::Walnut,S*End,T*112.,166.,12.,12.,328.,true);
                    Block(F::Brass,S*End,T*112.,289.,16.,16.,9.);
                }
                Block(F::DarkWood,0,S*112.,321.,End*2.+80.,13.,17.);
                Block(F::Cream,S*End,0,331.,17.,291.,12.);
            }
            // Pleated retractable bays share a timber frame and terrace apron.
            const int Bays=FMath::Max(4,FMath::RoundToInt(End/47.));
            const double Start=-End-39.,Span=-2.*Start,Pitch=Span/Bays;
            for(int J=0;J<Bays;++J){
                const double U=Start+J*Pitch;
                for(int Side:{-1,1}){
                    const FVector A=P(U,Side*77.,341.),B=P(U+Pitch*.50,Side*77.,318.);
                    const FVector C=P(U+Pitch,Side*77.,341.);
                    const FVector AB=B-A,BC=C-B;
                    const F M=(J%3==0)?Cloth:F::Cream;
                    Box(M,(A+B)*.5,{AB.Size(),140.,3.8},AB.Rotation());
                    Box(M,(C+B)*.5,{BC.Size(),140.,3.8},BC.Rotation());
                }
                Block(F::Oak,U,0,335.,6.5,302.,8.);
            }
            for(int S:{-1,1}){
                FVector Last(-End,S*117.,306.);
                for(int J=1;J<=12;++J){
                    const double t=J/12.;
                    const FVector Next(End*(2.*t-1.),S*117.,306.-49.*FMath::Sin(PI*t));
                    Rod(F::Coal,Last,Next,1.65);
                    if(J<12 && J%2){
                        Rod(F::Steel,Next,Next-Up*7.,1.8);
                        Shape(Ball,F::Bulb,P(Next.X,Next.Y,Next.Z-11.),{8.5,8.5,11.});
                    }
                    Last=Next;
                }
            }
            break;
        }
        case K::PatioPlanter:
        case K::GardenBorder:
        {
            const bool Garden=K(Object.Model)==K::GardenBorder;
            const double W=Garden?625.:58.,H=Garden?172.:262.;
            Block(F::Dust,0,0,13.,W-6.,H-6.,26.,true);
            Block(F::Cream,0,0,32.,W,H,18.,true);
            Block(F::Walnut,0,0,42.,W-12.,H-12.,4.);
            if(Garden){
                for(int S:{-1,1})for(int Slat=0;Slat<3;++Slat)
                    Block(F::Oak,0,S*(H*.5-7.-5.*Slat),45.,W-4.,4.3,5.,true);
            }
            // Long borders are planted in drifts with fresh, upright young leaves
            // rising through the arching outer leaves of each rosette.
            TArray<FVector> V[3];TArray<int32> Tri[3];
            const int Count=Garden?14:6;
            for(int J=0;J<Count;++J){
                const double U=Garden?((J/2)/6.-.5)*(W-90.):((J%2)-.5)*13.;
                const double Depth=Garden?((J%2)-.5)*56.:((J+.5)/Count-.5)*(H-32.);
                for(int L=0;L<13;++L){
                    const double A=L*2.39996+J*.91;
                    const double Reach=(Garden?54.:22.)*(.65+.25*FMath::Cos(A))*(L<8?1.:.47);
                    const double Height=(Garden?49.:37.)+(J%3)*7.+(L>=8?29.:0.);
                    const FVector Base=P(U,Depth,42.5),Dir=X*FMath::Cos(A)+Y*FMath::Sin(A);
                    const FVector Side=FVector::CrossProduct(Up,Dir);
                    const FVector Mid=Base+Dir*(Reach*.43)+Up*(Height*.84);
                    const FVector Tip=Base+Dir*Reach+Up*(Height*(L<8?.61:1.));
                    const double Width=Garden?10.:5.8;
                    const int Col=(L+J)%3,I=V[Col].Num();
                    V[Col].Append({Base,Mid-Side*Width,Mid+Up*3.5,Mid+Side*Width,Tip});
                    Tri[Col].Append({I,I+1,I+2,I,I+2,I+3,I+1,I+4,I+2,I+2,I+4,I+3});
                }
            }
            const FColor Greens[]={FColor(41,103,74),FColor(104,143,81),FColor(68,122,94)};
            for(int J=0;J<3;++J)FoldedPanels(V[J],Tri[J],Greens[J]);
            break;
        }
        case K::ShadePergola:
        {
            Block(F::Plaster,0,0,19,474,144,38,true);Block(F::Cream,0,0,40,480,150,8);
            for(int S:{-1,1}){
                for(int J=0;J<5;++J)Block(F::Oak,0,S*(53.+J*7.5),44.,464,6.3,6,true);
                for(int U:{-1,1})Block(F::Steel,U*227.,S*60.,145.,8,8,284,true);
                Block(F::Walnut,0,S*63.,282.,490,14,17);
            }
            Block(F::DarkWood,0,0,46,445,73,6);
            for(int I=-9;I<=9;++I){
                Block(F::Oak,I*26.,0,296.,12,202,19);
                for(int S:{-1,1}) {
                    const FVector Base=P(I*22.,S*16.,50.);
                    const FVector Tip=Base+Y*(S*(17.+(I+9)%3*4.))+X*((I%4)*3.)+Up*(27.+(I+10)%5*4.);
                    Shape(Ball,I%3?F::Jade:F::Teal,(Base+Tip)*.5,{8.,11.,(Tip-Base).Size()},FRotationMatrix::MakeFromZ(Tip-Base).Rotator());
                }
            }
            break;
        }
        }
    }
}
