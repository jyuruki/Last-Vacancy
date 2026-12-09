#include "MotelRoom.h"
#include "MotelStationMarket.h"

void AMotelRoom::BuildRailDistrict(int I)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[I];const auto H=R.Half;const double Z=R.Height;
    const FVector Up=FVector::UpVector;
    const FVector Along=R.RailAxis?FVector::RightVector:FVector::ForwardVector;
    const FVector Across=FVector::CrossProduct(Up,Along);
    const double Length=H[R.RailAxis],Breadth=H[1-R.RailAxis];
    const bool Hall=R.RailDistrict==0,Market=R.RailDistrict==1,Garden=R.RailDistrict==2;
    const F Walls[]={F::TileAlt,F::Tobacco,F::Plaster,F::Cream,F::White,F::TileAlt};
    const F Trims[]={F::BlueGlass,F::Rust,F::Jade,F::Maroon,F::Steel,F::Petrol};
    const F Wall=R.MetroTheme>=0?Walls[R.MetroTheme%6]:Garden?F::Plaster:Market?F::Cream:F::Tile;
    const F Trim=R.MetroTheme>=0?Trims[R.MetroTheme%6]:Hall?F::Brass:Garden?F::Jade:Market?F::Walnut:F::Petrol;
    const auto Rot=Along.Rotation();
    const F Paving[]={F::TileAlt,F::Tile,F::Oak,F::Dust,F::TileAlt,F::Tile};
    Box(R.MetroMain?Paving[R.MetroTheme%6]:Garden?F::Dust:F::TileAlt,{0,0,-17},{2*H.X+6,2*H.Y+6,34},{},true);
    // Street paving runs in world space, across district boundaries.
    for(int Axis=0;Axis<2;++Axis){
        const double Start=FMath::CeilToDouble((R.Center[Axis]-H[Axis])/248.)*248.-R.Center[Axis];
        for(double V=Start;V<H[Axis];V+=248.){
            FVector At(0,0,.45),Size(2*H.X+4.,2*H.Y+4.,.8);At[Axis]=V;Size[Axis]=1.35;
            Box(F::Dust,At,Size);
        }
    }
    for(int Side=0;Side<4;++Side){
        const auto N=FMotelLayout::Normal(Side),T=FMotelLayout::Tangent(Side);
        const double Span=H[Side<2?1:0],Depth=H[Side<2?0:1];
        TArray<FVector2D> Cuts;
        if(Side==0 && FMotelCity::ExitGallery(Layout,I)){
            Cuts.Add({-245.,245.});
            Box(Wall,N*Depth+Up*((Z+350.)*.5),{18.,490.,Z-350.},N.Rotation(),true);
        }
        for(const auto& E:Layout.Passages){
            const bool AtA=E.A==I && E.SideA==Side,AtB=E.B==I && (E.SideA^1)==Side;
            if(!AtA&&!AtB)continue;
            const auto& Neighbor=Layout.Rooms[AtA?E.B:E.A];
            const double Lane=((AtA?E.MouthA:E.MouthB)-R.Center).Dot(T);
            Cuts.Add({Lane-E.HalfWidth,Lane+E.HalfWidth});
            if(E.Depth()<14.){
                const double Other=Neighbor.Height+Neighbor.Center.Z-R.Center.Z;
                if(Other<Z-4.)Box(Wall,N*Depth+T*Lane+Up*((Other+Z)*.5),{9.,2*E.HalfWidth,Z-Other},N.Rotation());
            }else{
                // Match the finished lining of the transfer tunnel at the landing.
                const double Head=352.;
                if(Head+8.<Z)Box(Wall,N*Depth+T*Lane+Up*((Head+Z)*.5),{14,2*E.HalfWidth,Z-Head},N.Rotation());
                Box(Trim,N*Depth+T*Lane+Up*(Head+1.),{26,2*E.HalfWidth+15,12},N.Rotation());
            }
        }
        for(const auto& E:Layout.Entrances)if(E.Room==I && E.Side==Side){
            Cuts.Add({E.Offset-76.,E.Offset+76.});
            Box(Wall,N*Depth+T*E.Offset+Up*((Z+235.)*.5),{16,152,Z-235.},N.Rotation(),true);
        }
        auto Face=[&](double Start,double End){
            const double W=End-Start;if(W<2.)return;
            const auto C=N*Depth+T*((Start+End)*.5);const auto Align=N.Rotation();
            Box(Wall,C+Up*(Z*.5),{18,W,Z},Align,true);
            if(W<70.)return;
            Box(Trim,C-N*11.+Up*35.,{8,W,70},Align);
            Box(F::Brass,C-N*14.+Up*72.,{3,W,4},Align);
            if(R.MetroMain){
                // A station's panoramic enamel panel spans a continuous wall
                // bay only. Leave the lower wall clear for fixtures and exits.
                const int Theme=R.MetroTheme%6;
                const F Field[]={F::Petrol,F::Maroon,F::Walnut,F::DarkWood,F::BlueGlass,F::Coal};
                Box(Field[Theme],C-N*15.+Up*371.,{15,W,217},Align);
                for(double Ht:{263.,480.})Box(Trim,C-N*24.+Up*Ht,{9,W,10},Align);
                if(W>806.){
                    const double Wide=FMath::Min(W-81.,985.),High=Wide/3.;
                    const auto Panel=C-N*42.+Up*368.;
                    Box(F::Brass,Panel,{11,Wide+19.,High+19.},Align);
                    const auto Art=FString::Printf(TEXT("/Game/Motel/Atlas/T_MetroMural%d"),Theme);
                    FerryPrint(*Art,Panel-N*7.,-N,Wide,High,false,.95f);
                }
            }
            const int Bays=FMath::FloorToInt(W/427.);
            for(int K=0;K<Bays;++K){
                const auto Rib=C+T*(W*((K+.5)/Bays-.5));
                Box(Hall?F::Cream:F::TileAlt,Rib-N*13.+Up*(Z*.5),{23,51,Z-9.},Align);
                if(Garden)Box(F::Oak,Rib-N*26.+Up*(Z*.55),{6,20,Z*.68},Align);
                if(K%2==0 && W>620.){
                    Box(F::Coal,Rib-N*25.+Up*(Z*.71),{18,39,55},Align);
                    Box(F::Bulb,Rib-N*35.+Up*(Z*.71),{4,30,44},Align);
                }
            }
        };
        Cuts.Sort([](const auto& A,const auto& B){return A.X<B.X;});
        double Cursor=-Span;
        for(const auto& Gap:Cuts){
            Face(Cursor,FMath::Clamp(Gap.X,-Span,Span));Cursor=FMath::Max(Cursor,FMath::Min(Gap.Y,Span));
        }
        Face(Cursor,Span);
    }
    if(R.MetroMain){
        BuildMetroArchitecture(I);
        BuildStationMarket(I);
        return;
    }
    // A station nave, a saw-tooth market roof and a garden lantern use different sections and rooflights.
    const int Plates=Hall?12:Market?8:6;
    auto Section=[&](int K){
        const double U=double(K)/Plates,Edge=2*U-1.;
        const double Lift=Hall?225.*FMath::Cos(Edge*PI*.5):Market?(K%2?74.:0.):Garden?156.*(1.-FMath::Abs(Edge)):58.*(1.-FMath::Abs(Edge));
        return Across*(Edge*Breadth)+Up*(Z+Lift);
    };
    for(int K=0;K<Plates;++K){
        const auto A=Section(K),B=Section(K+1),V=B-A,Mid=(A+B)*.5;
        const auto Roll=FRotationMatrix::MakeFromXY(Along,V).Rotator();
        Box(Hall?F::Plaster:Garden?F::Cream:Market && K%2?F::TileAlt:F::Steel,Mid+Up*11.,
            {2*Length+7.,V.Size()+4.,22.},Roll,true);
        const double Gable=FMath::Max(A.Z,B.Z)-Z;
        if(Gable>3.)for(int End:{-1,1}){
            const auto Edge=Along*(Length*End)+Across*(Mid.Dot(Across))+Up*(Z+Gable*.5);
            Box(Wall,Edge,{11.,2*Breadth/Plates+2.,Gable+2.},Rot);
        }
        for(int J=-2;J<=2;++J){
            const auto Beam=Mid+Along*(Length*J*.47)-Up*15.;
            Box(Hall || Garden?F::Oak:F::Steel,Beam,{Hall?29.:17.,V.Size()+4.,Hall?32.:23.},Roll);
        }
        if((Hall || Garden) && (K==Plates/2 || K==Plates/2-1)){
            for(int Pane=-2;Pane<=2;++Pane)
                Box(F::Moon,Mid+Along*(Length*.389*Pane)-Up*3.,{Length*.36,V.Size()*.66,4.},Roll);
        }else if(Market && K%4==1){
            Box(F::Cream,Mid-Up*4.,{Length*1.92,V.Size()*.31,5.},Roll);
        }
    }
    // The lower pedestrian ceiling continues over both public aisles. Cross-runs
    // of fluorescent lighting illuminate the approach to a transfer even before power is restored.
    for(int Axis=0;Axis<2;++Axis){
        const auto A=Axis?FVector::RightVector:FVector::ForwardVector;
        const auto Side=Up.Cross(A);
        const double Span=H[Axis];
        const int Bays=FMath::Max(2,FMath::CeilToInt(2*Span/800.));
        const double Step=2*Span/Bays;
        const double Ceiling=Hall?487.:365.;
        if(Axis==0)Box(F::Steel,{0,0,Ceiling+11.},{2*H.X+5,580.,18.});
        else for(int J:{-1,1})Box(F::Steel,A*((Span+290.)*.5*J)+Up*(Ceiling+11.),{Span-290.,580.,18.},A.Rotation());
        for(int K=0;K<Bays;++K){
            const auto At=A*((K+.5)*Step-Span)+Up*Ceiling;
            for(int Hand:{-1,1}){
                const auto Strip=At+Side*(Hand*167.);
                Box(F::Steel,Strip,{Step*.78,22.,8.},A.Rotation());
                Box(F::Bulb,Strip-Up*5.,{Step*.76,13.,3.},A.Rotation());
            }
            Lamp(At-Up*68.,{244,241,222},Hall?223.f:145.f,1290.f);
            // The outer alleys include equipment, staff doors, and alternative horde routes.
            for(int Hand:{-1,1}){
                const auto Rim=At+Side*((H[1-Axis]-144.)*Hand);
                Box(F::Steel,Rim,{Step*.46,17.,8.},A.Rotation());
                Box(F::Moon,Rim-Up*5.,{Step*.45,10.,3.},A.Rotation());
                Lamp(Rim-Up*71.,{228,232,225},Hall?155.f:107.f,1170.f);
                for(int End:{-1,1})Pipe(F::Steel,Rim+A*(End*Step*.18),Rim+A*(End*Step*.18)+Up*(Z-Ceiling+5.),2.5);
            }
        }
    }
    BuildStationMarket(I);
}


