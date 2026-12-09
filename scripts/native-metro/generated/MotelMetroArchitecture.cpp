#include "MotelRoom.h"
#include "MotelRailService.h"
#include "MotelAtlas.h"
#include "MotelStationMarket.h"

// Carry the silhouette of each station from its public hall down to both
// boarding faces. All overhead work stays above the shop signs and stairs.
void AMotelRoom::BuildMetroArchitecture(int I)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[I];
    const int Theme=R.MetroTheme%6;
    const FVector Up=FVector::UpVector;
    const F Frames[]={F::Petrol,F::Rust,F::Walnut,F::Maroon,F::Oak,F::Brass};
    const F Panels[]={F::BlueGlass,F::TileAlt,F::Cream,F::DarkWood,F::White,F::Petrol};
    const F Glow=Theme==0 || Theme==4 || Theme==5?F::Moon:F::Bulb;
    const F Frame=Frames[Theme];
    const double Z=R.Height;
    if(!R.Slot.Y){
        const auto A=MotelRail::Along(R),B=MotelRail::Across(R);
        const double U=MotelRail::AlongHalf(R);
        for(int Hand:{-1,1}){
            const auto Side=B*Hand;
            const double Edge=MotelRail::ShuttleEdge(R,Hand)*Hand;
            const double Span=R.Half[1-R.RailAxis]-Edge;
            const auto Axis=Side*(Edge+.5*Span);
            const int Bays=FMath::CeilToInt(2.*U/990.);
            for(int Bay=0;Bay<Bays;++Bay){
                const auto C=Axis+A*((2.*Bay+1.)*U/Bays-U)+Up*(Z-18.);
                const double Drop=Theme==0?55.+35.*FMath::Sin(Bay*.93):Theme==4?112.:65.;
                for(int S:{-1,1}){
                    const auto Rim=C+Side*(S*Span*.45);
                    const auto Mid=C-Up*(Theme==2?Drop:0.);
                    const auto End=Rim-Up*(Theme==2?0.:Drop);
                    Pipe(Frame,Mid,End,22);
                    Pipe(Glow,Mid-Up*13.,End-Up*13.,5);
                    if(Theme==1){Pipe(Frame,Mid-Up*Drop,Rim,11);Pipe(Frame,Mid-Up*Drop,End,10);}
                    if(Theme==2 || Theme==4)Pipe(Frame,Mid,Rim+Up*16.,12);
                }
                if(Theme==3 || Theme==5){
                    Pipe(Frame,C,C-Up*87.,4);
                    Shape(Ball,Theme==3 && Bay%2?F::Neon:Glow,C-Up*103.,{52,52,Theme==3?72.:52.});
                    Shape(Round,Frame,C-Up*74.,{34,34,10});
                }
            }
        }
        return;
    }

    const int Long=R.Half.X>=R.Half.Y?0:1;
    const FVector A=Long?FVector::RightVector:FVector::ForwardVector,B=Up.Cross(A);
    const double U=R.Half[Long],V=R.Half[1-Long];
    auto At=[&](double X,double Y,double H){return A*X+B*Y+Up*H;};
    auto Beam=[&](F Finish,FVector P,FVector Q,double Width,double Height){
        Box(Finish,(P+Q)*.5,{(Q-P).Size()+1.,Width,Height},(Q-P).Rotation());
    };
    auto Ring=[&](F Finish,FVector Center,FVector X,FVector Y,double Radius,float Diameter){
        auto Point=[&](double T){return Center+Radius*(X*FMath::Cos(T)+Y*FMath::Sin(T));};
        for(int K=0;K<32;++K)Pipe(Finish,Point(K*PI/16.),Point((K+1)*PI/16.),Diameter);
    };

    // A continuous roof closes the street side even at the valleys of the
    // folded soffits. The raised central aisle leaves the full height visible.
    Box(F::Steel,Up*(Z+10.),{2.*R.Half.X+7.,2.*R.Half.Y+7.,20.},{},true);
    const int PanelsAcross=Theme==4?8:16;
    auto Roof=[&](int K){
        const double T=2.*K/PanelsAcross-1.;
        double Dip=0.;
        switch(Theme){
        case 0:Dip=168.*T*T;break;
        case 1:Dip=158.*FMath::Abs(T);break;
        case 2:Dip=K%2?56.:0.;break;
        case 3:Dip=75.*FMath::Abs(T);break;
        case 4:Dip=(K%2?115.:0.)+62.*FMath::Abs(T);break;
        default:Dip=165.*(1.-FMath::Sqrt(FMath::Max(0.,1.-T*T)));break;
        }
        return At(0,V*T,Z-16.-Dip);
    };
    const int Ribs=FMath::CeilToInt(U/285.);
    for(int K=0;K<PanelsAcross;++K){
        const auto P=Roof(K),Q=Roof(K+1);
        Beam(Panels[Theme],P,Q,2.*U+3.,15.);
        for(int J=0;J<Ribs;++J){
            const auto Offset=A*((2.*J+1.)*U/Ribs-U)-Up*21.;
            Beam(Frame,P+Offset,Q+Offset,28.,32.);
            if(Theme==1){
                Beam(Frame,P+Offset-Up*83.,Q+Offset-Up*83.,17.,13.);
                Pipe(Frame,P+Offset-Up*(K%2?83.:0.),Q+Offset-Up*(K%2?0.:83.),11.);
            }
        }
        if(K%2==0 || Theme==2){
            const auto C=(P+Q)*.5-Up*10.;
            Beam(Theme==2?F::Oak:Glow,C-A*U,C+A*U,Theme==2?25.:12.,6.);
        }
    }
    // The shop blocks are structural piers. Build up from their actual solid
    // footprints so the branching supports never obstruct the alleys below.
    for(const auto& Fixture:Interiors[I].Fixtures){
        if(Fixture.Model!=MotelMarket::RetailCore)continue;
        const auto C=Fixture.Center-R.Center;
        const double H=Z-415.;
        const auto Toward=(-C).GetSafeNormal2D();
        const auto Foot=C+Up*415.+FVector(FMath::Sign(-C.X)*(Fixture.Half.X-65.),FMath::Sign(-C.Y)*(Fixture.Half.Y-65.),0.);
        const auto Fork=Foot+Up*(H*.30);
        if(Theme==1){
            for(int S:{-1,1})Beam(Frame,Foot+B*(S*31.),Foot+B*(S*31.)+Up*H,17.,22.);
            for(int K=0;K<6;++K){
                const auto D=Foot+Up*(K*H/6.);
                Pipe(Frame,D-B*31.,D+B*31.+Up*(H/6.),11.);
                Pipe(Frame,D+B*31.,D-B*31.+Up*(H/6.),11.);
            }
        }else if(Theme==2 || Theme==4){
            Pipe(Frame,Foot,Fork,46.);
            for(int K=0;K<7;++K){
                const auto Direction=Toward.RotateAngleAxis(K*360./7.,Up);
                Beam(Frame,Fork,Foot+Direction*192.+Up*H,19.,23.);
            }
        }else{
            Pipe(Frame,Foot,Foot+Up*H,44.);
            for(int S:{-1,1})Pipe(Frame,Fork,Foot+B*(S*171.)+Up*H,21.);
            Shape(Round,F::Brass,Fork,{57,57,19});
        }
    }
    // Read the station name from either end of the main street, framed by
    // the local roof rather than a freestanding sign in the pedestrian path.
    const auto Name=MotelAtlas::StationName(R).ToUpper();
    for(int S:{-1,1}){
        const auto Sign=At(S*U*.78,0,381.);
        Box(Frame,Sign,{14.,397.,65.},A.Rotation());
        Box(F::Brass,Sign-Up*32.,{17.,398.,4.},A.Rotation());
        for(int Hand:{-1,1}){
            const auto Face=A*Hand,Tie=Sign+B*(Hand*167.);
            Lettering(*Name,Sign+Face*8.,Face.Rotation().Yaw,31.,{255,246,220});
            Pipe(F::Steel,Tie,FVector(Tie.X,Tie.Y,Z),3.);
        }
    }
    // Long light galleries in the peripheral lanes keep the alternative
    // routes readable even when a market block hides the main installation.
    for(int Axis=0;Axis<2;++Axis){
        const auto Run=Axis?B:A,Across=Up.Cross(Run);
        const double Half=Axis?V:U,Side=Axis?U:V;
        const int Bays=FMath::CeilToInt(2.*Half/925.);
        const double Step=2.*Half/Bays;
        for(int J=0;J<Bays;++J){
            const auto P=Run*((J+.5)*Step-Half);
            if(!Axis || FMath::Abs(P.Dot(Run))>480.)
                Lamp(P+Up*380.,{255,237,207},245.,1430.);
            for(int Hand:{-1,1}){
                const auto L=P+Across*((Side-144.)*Hand)+Up*342.;
                Box(Frame,L,{Step*.64,29.,10.},Run.Rotation());
                Box(Glow,L-Up*6.,{Step*.61,17.,4.},Run.Rotation());
                for(int S:{-1,1}){
                    const auto Tie=L+Run*(S*Step*.25);
                    Pipe(F::Steel,Tie,Tie+Up*(Z-342.),3.);
                }
                Lamp(L-Up*47.,{234,237,227},128.,1320.);
            }
        }
    }
    const FVector Crown=Up*532.;
    Lamp(Crown-Up*115.,{255,231,190},295.,1540.);
    Lamp(Crown+Up*70.,{240,231,216},460.,1530.);
    if(Theme==0){
        // A school of silver fish sweeps over the promenade in a breaking wave.
        for(int K=-8;K<=8;++K){
            const double T=K*.29;
            const auto Fish=At(K*105.,142.*FMath::Sin(T),505.+84.*FMath::Cos(T)+24.*(K&1));
            const auto Dir=(A+B*(.4*FMath::Cos(T))-Up*(.23*FMath::Sin(T))).GetSafeNormal();
            Shape(Ball,K%3?F::White:F::Moon,Fish,{119,29,41},Dir.Rotation());
            for(int S:{-1,1})Beam(F::BlueGlass,Fish-Dir*45.,Fish-Dir*81.+Up*(S*21.),9.,15.);
            Pipe(F::Steel,Fish,FVector(Fish.X,Fish.Y,Z),1.6);
        }
    }else if(Theme==1){
        // Four-faced railway clock under the iron train shed.
        Box(F::Coal,Crown,{211,211,217});
        for(int S:{-1,1})Box(F::Brass,Crown+Up*(111.*S),{234,234,9});
        Pipe(Frame,Crown+Up*110.,Up*Z,24.);
        for(auto N:{A,B,-A,-B}){
            const auto Dial=Crown+N*108.,T=Up.Cross(N);
            Shape(Round,F::Bulb,Dial,{192,192,5},FRotationMatrix::MakeFromZ(N).Rotator());
            for(int K=0;K<12;++K){
                const auto D=Up*FMath::Cos(K*PI/6.)+T*FMath::Sin(K*PI/6.);
                Pipe(F::Coal,Dial+N*4.+D*73.,Dial+N*4.+D*89.,7.);
            }
            Pipe(F::Coal,Dial+N*7.,Dial+N*7.-T*39.+Up*24.,10.);
            Pipe(F::Coal,Dial+N*8.,Dial+N*8.+T*48.+Up*42.,7.);
        }
    }else if(Theme==2){
        // Overlapping cedar parasols and concentric washi shades.
        for(int J=-1;J<=1;++J){
            const auto C=At(J*585.,J?68.:-68.,J?464.:549.);
            Pipe(F::Walnut,C,C+Up*(Z-C.Z),10.);
            for(int K=0;K<3;++K)Ring(K==1?F::Bulb:F::Oak,C-Up*(K*35.),A,B,72.+K*87.,K==1?23.:10.);
            for(int K=0;K<16;++K){
                const auto D=A.RotateAngleAxis(K*22.5,Up);
                Pipe(F::Walnut,C,C+D*246.-Up*70.,7.);
            }
        }
    }else if(Theme==3){
        // Festival street. Sagging strings span the aisle in red and ivory.
        for(int J=-6;J<=6;++J){
            const double X=J*U*.135;
            FVector Previous;
            for(int K=-3;K<=3;++K){
                const auto P=At(X,K*75.,506.+K*K*9.+21.*(J&1));
                if(K>-3)Pipe(F::Coal,Previous,P,3.);
                if(FMath::Abs(K)==3)Pipe(F::Steel,P,FVector(P.X,P.Y,Z),4.);
                Shape(Ball,(J+K)%3?F::Rust:F::Bulb,P-Up*39.,{49,49,67});
                for(int S:{-1,1})Shape(Round,F::Coal,P-Up*(39.+S*31.),{30,30,8});
                Previous=P;
            }
        }
    }else if(Theme==4){
        // Folded white peaks. Successive suspended ridges step up through the hall.
        for(int J=-4;J<=4;++J){
            const auto Peak=At(J*208.,91.*FMath::Sin(J*1.34),576.+39.*FMath::Cos(double(J)));
            Pipe(F::Steel,Peak,FVector(Peak.X,Peak.Y,Z),4.);
            for(int S:{-1,1}){
                const auto Eave=At(J*208.,S*297.,409.+(J&1)*45.);
                Beam(S>0?F::Cream:F::White,Peak,Eave,154.,18.);
                Beam(F::Moon,Peak-A*78.,Eave-A*78.,6.,9.);
                Beam(F::Oak,Peak+A*78.,Eave+A*78.,7.,14.);
            }
        }
    }else{
        // Suspended armillary sphere. The tilted orbital bands cross the axis
        // at different heights, making the silhouette change on approach.
        Pipe(F::Brass,Crown,Up*Z,9.);
        Shape(Ball,F::Moon,Crown,{124,124,124});
        for(int K=0;K<4;++K){
            const auto X=A.RotateAngleAxis(K*45.,Up),Y=Up.Cross(X).RotateAngleAxis(K*19.-27.,X);
            const double Radius=137.+K*36.;
            Ring(F::Brass,Crown,X,Y,Radius,9.);
            Shape(Ball,K%2?F::Bulb:F::Rust,Crown+X*Radius,{32,32,32});
        }
    }
}

