#include "MotelRoom.h"
namespace
{
    // Draw the same polygon that the walkway walls enclose. A bounding box around
    // an angled span would protrude through its fence and leave an overhanging roof.
    void AddWalkSlab(UProceduralMeshComponent& Mesh,int Section,const FMotelLayout::FPassage& Path,
        double Bottom,double Top,double EdgeAllowance,TArray<TArray<FVector>>& Collision)
    {
        TArray<FVector> Vertices,Normals;
        TArray<FVector2D> UV;
        TArray<int32> Indices;
        const FVector T=FMotelLayout::Tangent(Path.SideA),N=FMotelLayout::Normal(Path.SideA);
        auto Quad=[&](FVector A,FVector B,FVector C,FVector D,const FVector& Outward)
        {
            if(FVector::DotProduct(FVector::CrossProduct(B-A,C-A),Outward)<0)Swap(B,D);
            const int Start=Vertices.Num();
            Vertices.Append({A,B,C,D});
            Indices.Append({Start,Start+2,Start+1,Start,Start+3,Start+2});
            const FVector Along=(B-A).GetSafeNormal();
            const FVector Up=FVector::CrossProduct(Outward,Along);
            for(const FVector& V:{A,B,C,D})
            {
                Normals.Add(Outward);
                UV.Add(FVector2D(FVector::DotProduct(V,Along),FVector::DotProduct(V,Up))/100.);
            }
        };
        for(int i=1;i<Path.Path.Num();++i)
        {
            const FVector First=Path.Path[i-1],Last=Path.Path[i];
            const FVector SideA=T*(Path.Widths[i-1]+EdgeAllowance),SideB=T*(Path.Widths[i]+EdgeAllowance);
            const FVector Z(0,0,Bottom),Rise(0,0,Top-Bottom);
            const FVector A=First-SideA+Z,B=First+SideA+Z,C=Last+SideB+Z,D=Last-SideB+Z;
            const FVector Y=FVector::VectorPlaneProject(T,(Last-First).GetSafeNormal()).GetSafeNormal();
            FVector TopNormal=FVector::CrossProduct(T,Last-First).GetSafeNormal();
            if(TopNormal.Z<0.)TopNormal*=-1.;
            Quad(A+Rise,B+Rise,C+Rise,D+Rise,TopNormal);
            Quad(A,B,C,D,-TopNormal);
            Quad(B,C,C+Rise,B+Rise,Y);
            Quad(A,D,D+Rise,A+Rise,-Y);
            if(i==1)Quad(A,B,B+Rise,A+Rise,-N);
            if(i==Path.Path.Num()-1)Quad(C,D,D+Rise,C+Rise,N);
            Collision.Add({A,B,C,D,A+Rise,B+Rise,C+Rise,D+Rise});
        }
        Mesh.CreateMeshSection_LinearColor(Section,Vertices,Indices,Normals,UV,{}, {},false);
    }
}

void AMotelRoom::BuildPassage(const FMotelLayout::FPassage& P)
{
    using F=EFinish;
    const FVector N=FMotelLayout::Normal(P.SideA),T=FMotelLayout::Tangent(P.SideA);
    const double L=P.Depth();
    const auto At=[&](double d,double side,double z){return P.Section(d)+T*side+FVector(0,0,z);};
    const auto B=[&](F Finish,FVector Pos,double Length,double Width,double Height,bool Solid=false)
    {Box(Finish,Pos,{Length,Width,Height},N.Rotation(),Solid);};
    const auto Rail=[&](F Finish,FVector A,FVector Bp,double Thick,double High,bool Solid=false)
    {
        const FVector Line=Bp-A;
        Box(Finish,(A+Bp)*.5,{Line.Size2D()+1.5,Thick,High},Line.Rotation(),Solid);
    };
    const bool Porch=P.Style==FMotelLayout::Breezeway,Yard=P.Style==FMotelLayout::DeliveryYard;
    const bool Ship=FMotelLayout::IsShip(Layout.Rooms[P.B].Module);
    const bool Mall=Layout.Rooms[P.A].Module==FMotelLayout::MallWing;
    if(FMotelLayout::IsOpenMallSeed(LayoutSeed) && P.MouthA.Z==P.MouthB.Z)return;
    if(FMotelLayout::IsAdjoiningSeed(LayoutSeed) && !Ship && L<=91.)
    {
        const double W=P.HalfWidth;
        B(F::Dust,At(L*.5,0.,-8.),L+2.,W*2.+8.,16.,true);
        B(F::Petrol,At(L*.5,0.,247.),L+2.,W*2.+8.,26.,true);
        // A single lined reveal joins the two room shells. The purchased leaf
        // seals a 202 cm opening, so these jambs must also fill its flanks.
        for(int Side:{-1,1})
        {
            const double Width=W-101.+5.;
            B(F::DarkWood,At(L*.5,Side*(101.+Width*.5),117.),L+2.,Width,234.,true);
        }
        return;
    }
    const FName Name(*FString::Printf(TEXT("AccessSlab_%d_%d_%d"),RenderedSeed,P.A,P.B));
    auto* Slabs=NewObject<UProceduralMeshComponent>(this,Name);
    Slabs->SetNetAddressable();Slabs->SetupAttachment(RootComponent);
    Slabs->SetMobility(EComponentMobility::Static);
    Slabs->bUseComplexAsSimpleCollision=false;
    Slabs->SetCollisionProfileName(TEXT("BlockAll"));
    Slabs->SetGenerateOverlapEvents(false);Slabs->SetCanEverAffectNavigation(false);
    TArray<TArray<FVector>> Hulls;
    const auto Slab=[&](int Section,double Bottom,double Top,double Overhang,FColor Color,float Family,const FMotelLayout::FPassage& Shape)
    {
        AddWalkSlab(*Slabs,Section,Shape,Bottom,Top,Overhang,Hulls);
        if(auto* Material=UMaterialInstanceDynamic::Create(Surface,this))
        {
            Material->SetVectorParameterValue(TEXT("Color"),FLinearColor(Color));
            Material->SetScalarParameterValue(TEXT("WeatherFamily"),Family);
            Material->SetScalarParameterValue(TEXT("Roughness"),.90f);
            Slabs->SetMaterial(Section,Material);
        }
    };
    Slab(0,Mall?-29.:-16.,0.,10.,Mall?FColor(182,164,135):Ship?FColor(68,83,82):Yard?FColor(85,81,74):Porch?FColor(150,139,119):FColor(173,157,125),3.f,P);
    if(Mall && FMotelLayout::IsContinuousMallSeed(LayoutSeed))
    {
        if(P.MouthB.Z>P.MouthA.Z)
        {
            // One collision ramp under both tread lanes keeps the center usable for
            // a horde. The flared steel skirts extend to the lower shop floor.
            const double W=P.HalfWidth,Base=P.MouthA.Z-19.;
            for(int I=1;I<P.Path.Num();++I)
            {
                const FVector A=P.Path[I-1],End=P.Path[I];
                const double Rise=End.Z-A.Z,Run=FVector::Dist2D(A,End);
                for(int Side:{-1,1})
                {
                    const FVector Offset=T*(Side*(W+1.));
                    TArray<FVector> Skirt,Guard;
                    for(FVector Point:{A,End})for(int S:{-1,1})
                    {
                        const FVector Q=Point+Offset+T*(S*7.);
                        Skirt.Add(FVector(Q.X,Q.Y,Base));Skirt.Add(Q+FVector(0,0,84.));
                        Guard.Add(Q+FVector(0,0,80.));Guard.Add(Q+FVector(0,0,182.));
                    }
                    Hulls.Add(MoveTemp(Skirt));Hulls.Add(MoveTemp(Guard));
                    Pipe(F::Coal,A+Offset+FVector(0,0,94),End+Offset+FVector(0,0,94),11.);
                    Pipe(F::Cream,A+Offset+FVector(0,0,83),End+Offset+FVector(0,0,83),4.);
                    const int Panels=FMath::Max(1,FMath::CeilToInt(Run/69.));
                    for(int J=0;J<Panels;++J)
                    {
                        const FVector Mid=FMath::Lerp(A,End,(J+.5)/Panels)+Offset;
                        double H=Mid.Z-Base+24.;
                        B(F::Steel,FVector(Mid.X,Mid.Y,Base+H*.5),Run/Panels+.3,14,H);
                        B(F::BlueGlass,Mid+FVector(0,0,53.),Run/Panels-.6,7,56.+Rise/Panels);
                        B(F::Steel,Mid+FVector(0,0,43.),3,9,73.);
                    }
                }
                if(Rise>1.)
                {
                    const int Count=FMath::CeilToInt(Rise/14.);
                    const double Tread=Run/Count,Height=Rise/Count;
                    for(int J=0;J<Count;++J)
                    {
                        const FVector Mid=FMath::Lerp(A,End,(J+.5)/Count);
                        B(F::Steel,Mid+FVector(0,0,2),Tread-.45,W*2.-14.,Height);
                        const FVector Nosing=Mid-N*(Tread*.5-2.)+FVector(0,0,Height*.5+2.8);
                        B(F::Brass,Nosing,3.,W*2.-18.,1.);
                        for(int Side:{-1,1})
                            B(F::Coal,Mid+T*(Side*(W-13.))+FVector(0,0,Height*.5+2.9),Tread-3.,3.,1.);
                    }
                }
                else
                {
                    const FVector Mid=(A+End)*.5;
                    B(F::Steel,Mid+FVector(0,0,1.),Run,W*2.-9.,2.);
                    for(int J=-4;J<=4;++J)
                        B(F::Coal,Mid+T*(J*W*.19)+FVector(0,0,2.2),Run-6.,1.5,.6);
                }
            }
        }
        else
        {
            // A pair of expansion strips follows the joint between adjoining plazas.
            for(double U:{.21,.79})B(F::Brass,At(L*U,0,.45),1.8,P.HalfWidth*2.-6.,.8);
        }
        Slabs->SetCollisionConvexMeshes(Hulls);
        AddInstanceComponent(Slabs);Slabs->RegisterComponent();
        return;
    }
    if(Mall)
    {
        // These continuous guard hulls close the gaps between the glazed rails.
        // Their corners follow the expanding deck, including its changes of pitch.
        for(int Side:{-1,1})
        {
            auto Edge=P;
            for(int I=0;I<Edge.Path.Num();++I)
            {
                Edge.Path[I]+=T*(Side*(Edge.Widths[I]+3.));
                Edge.Widths[I]=4.;
            }
            Slab(Side<0?1:2,-23.,38.,0.,FColor(53,95,90),3.f,Edge);
            for(int I=1;I<Edge.Path.Num();++I)
            {
                const FVector A=Edge.Path[I-1],Z=Edge.Path[I];
                TArray<FVector> Guard;
                for(FVector End:{A,Z})for(double H:{36.,170.})for(double Offset:{-4.,4.})
                    Guard.Add(End+T*Offset+FVector(0,0,H));
                Hulls.Add(MoveTemp(Guard));
                for(double H:{76.,116.,168.})Pipe(H==168.?F::Brass:F::Steel,A+FVector(0,0,H),Z+FVector(0,0,H),H==168.?7.:3.);
                const int Bays=FMath::Max(1,FMath::CeilToInt(FVector::Dist2D(A,Z)/237.));
                for(int K=0;K<Bays;++K)
                {
                    const FVector Foot=FMath::Lerp(A,Z,double(K)/Bays);
                    B(F::Petrol,Foot+FVector(0,0,97),7,8,142);
                }
            }
        }
        Slabs->SetCollisionConvexMeshes(Hulls);
        AddInstanceComponent(Slabs);Slabs->RegisterComponent();
        const bool Incline=FMath::Abs(P.MouthB.Z-P.MouthA.Z)>1.;
        // Treads are on one side; the parallel half is a continuous accessible
        // ramp. Both share the same sloped collision surface for pawn movement.
        if(Incline)
        {
            for(int I=2;I<P.Path.Num()-1;++I)
            {
                const FVector A=P.Path[I-1],End=P.Path[I];
                const double Rise=End.Z-A.Z;
                if(FMath::Abs(Rise)<1.)continue;
                const int Steps=FMath::CeilToInt(FMath::Abs(Rise)/13.);
                const double Run=FVector::Dist2D(A,End)/Steps,H=FMath::Abs(Rise)/Steps;
                for(int K=0;K<Steps;++K)
                {
                    const double Alpha=(K+.5)/Steps;
                    const double Wide=FMath::Lerp(double(P.Widths[I-1]),double(P.Widths[I]),Alpha)-12.;
                    const FVector Mid=FMath::Lerp(A,End,Alpha)+T*(Wide*.5);
                    B(F::TileAlt,Mid+FVector(0,0,.75),Run-.4,Wide-3,H);
                    B(F::Brass,Mid-N*(FMath::Sign(Rise)*(Run*.5-2.))+FVector(0,0,H*.5+1.25),3.,Wide-7,1.);
                }
            }
        }
        // Trestles stop at the crossing below so both levels have a clear lane.
        // Short pergolas and lantern standards punctuate the longer shopping walks.
        const auto ClearForPier=[&](FVector Top)
        {
            for(const auto& Walk:Layout.Passages)
            {
                if(&Walk==&P)continue;
                const double Depth=Walk.DepthOf(Top);
                if(Depth< -38. || Depth>Walk.Depth()+38.)continue;
                float Width=0;const FVector Below=Walk.Section(Depth,&Width);
                const double Across=FMath::Abs(FVector::DotProduct(Top-Below,FMotelLayout::Tangent(Walk.SideA)));
                if(Top.Z>Below.Z-38. && Across<Width+65.)return false;
            }
            for(const auto& Shop:Layout.Rooms)
            {
                const FVector Local=Top-Shop.Center;
                if(Local.Z> -38. && FMath::Abs(Local.X)<Shop.Half.X+38. && FMath::Abs(Local.Y)<Shop.Half.Y+38.)return false;
            }
            return true;
        };
        const int Bays=FMath::Max(1,FMath::FloorToInt(L/795.));
        for(int K=0;K<Bays;++K)
        {
            const double Depth=(K+.5)*L/Bays;
            float W=0;const FVector Ground=P.Section(Depth,&W);
            for(int Side:{-1,1})
            {
                const FVector Foot=Ground+T*(Side*(W+9.));
                if(ClearForPier(Foot))
                {
                    constexpr double Grade=-245.;
                    const double Cap=Foot.Z-20.;
                    B(F::Cream,FVector(Foot.X,Foot.Y,(Grade+Cap)*.5),29,39,Cap-Grade);
                    B(F::Dust,FVector(Foot.X,Foot.Y,Grade+10.),57,66,22);
                    B(F::Petrol,FVector(Foot.X,Foot.Y,Cap-9.),44,54,20);
                }
                if(!Incline && K%3==1)
                {
                    B(F::Petrol,Foot+FVector(0,0,168),16,17,336);
                    B(F::Cream,Foot+FVector(0,0,332),144,20,18);
                }
            }
            if(!Incline && K%3==1)
            {
                for(int Rib=-2;Rib<=2;++Rib)
                    B(F::Oak,Ground+N*(Rib*31.)+FVector(0,0,345),10,2*W+43,16);
            }
            else
            {
                const FVector Foot=Ground+T*((K%2?1.:-1.)*(W+5.));
                B(F::Steel,Foot+FVector(0,0,149),8,8,298);
                B(F::Cream,Foot+FVector(0,0,300),24,24,5);
                B(F::Bulb,Foot+FVector(0,0,312),18,18,21);
                B(F::Petrol,Foot+FVector(0,0,325),29,29,5);
            }
        }
        return;
    }
    if(!Yard)
    {
        const double H=Porch?330.:281.;
        const bool Plaster=P.Style==FMotelLayout::Threshold;
        Slab(1,H,H+14.,14.,Ship?FColor(69,90,88):Plaster?FColor(165,153,128):FColor(101,63,46),Ship?2.f:Plaster?1.f:4.f,P);
    }
    if(Ship)
    {
        for(int Side:{-1,1})
        {
            auto Wall=P;
            for(int i=0;i<Wall.Path.Num();++i)
            {
                Wall.Path[i]+=T*(Side*(Wall.Widths[i]+4.));Wall.Widths[i]=5.;
            }
            Slab(Side<0?2:3,0.,Yard?99.:281.,0.,Yard?FColor(45,72,77):FColor(83,106,99),2.f,Wall);
        }
    }
    Slabs->SetCollisionConvexMeshes(Hulls);
    AddInstanceComponent(Slabs);Slabs->RegisterComponent();
    // The barrier is part of the origin frontage. Extend its jambs to the outer wall
    // so the complete span is blocked even where it opens onto a broad yard.
    float GateWidth=0.f;P.Section(P.GateDepth,&GateWidth);
    const double Jamb=GateWidth-101;
    for(int Side:{-1,1})if(Jamb>0)
    {
        B(P.Outside?F::Steel:F::Petrol,At(P.GateDepth,Side*(101+Jamb*.5),115),18,Jamb+2,230,true);
        B(F::Brass,At(P.GateDepth-10,Side*(101+Jamb*.5),82),3,Jamb,4);
    }
    const FVector Sconce=P.GatePoint()-N*26.+T*(GateWidth-8.)+FVector(0,0,204);
    B(F::Brass,Sconce,11,13,26);
    B(F::Bulb,Sconce-N*6.5,3,8,16);
    Lamp(Sconce-N*82.-T*31.,FColor(253,191,133),90,515);
    if(Ship)
    {
        for(int Side:{-1,1})for(int i=1;i<P.Path.Num();++i)
        {
            const FVector A=P.Path[i-1]+T*(Side*(P.Widths[i-1]-2.)),End=P.Path[i]+T*(Side*(P.Widths[i]-2.));
            Pipe(F::Brass,A+FVector(0,0,96),End+FVector(0,0,96),6.);
            if(Yard)
            {
                for(double Z:{127.,160.,200.,243.})
                    Rail(F::Steel,A+FVector(0,0,Z),End+FVector(0,0,Z),5.,6.,true);
                const int Posts=FMath::Max(1,FMath::CeilToInt(FVector::Dist2D(A,End)/100.));
                for(int k=0;k<Posts;++k)
                    B(F::Cream,FMath::Lerp(A,End,double(k)/Posts)+FVector(0,0,170),7,8,145,true);
            }
            else
            {
                const FVector Mid=(A+End)*.5-T*(Side*5.);
                B(F::Steel,Mid+FVector(0,0,168),22,8,14);
                B(F::Bulb,Mid+FVector(0,0,168)-T*(Side*5.),15,4,9);
            }
        }
        for(int i=1;i<P.Path.Num();++i)
        {
            const FVector A=P.Path[i-1],End=P.Path[i];const double Rise=End.Z-A.Z;
            if(FMath::Abs(Rise)<1.)continue;
            const int Count=FMath::CeilToInt(FMath::Abs(Rise)/15.);
            const double Run=FVector::Dist2D(A,End)/Count,H=FMath::Abs(Rise)/Count;
            for(int k=0;k<Count;++k)
            {
                const FVector Mid=FMath::Lerp(A,End,(k+.5)/Count);
                B(F::Steel,Mid+FVector(0,0,.8),Run-.15,2*P.HalfWidth-3,H);
                B(F::Brass,Mid-N*(FMath::Sign(Rise)*(Run*.5-2.5))+FVector(0,0,H*.5+1.4),4,2*P.HalfWidth-9,1.);
            }
        }
        Lamp(At(L*.58,0,227),Yard?FColor(184,218,234):FColor(232,199,149),175,650);
        return;
    }
    for(int i=1;i<P.Path.Num();++i)
    {
        const FVector First=P.Path[i-1],Last=P.Path[i];
        const double WidthA=P.Widths[i-1],WidthB=P.Widths[i];
        for(int Side:{-1,1})
        {
            const FVector A=First+T*Side*(WidthA+4),Bp=Last+T*Side*(WidthB+4);
            const auto SideBeam=[&](F Finish,double Z,double Width,double Height,bool Solid=false)
                {Rail(Finish,A+FVector(0,0,Z),Bp+FVector(0,0,Z),Width,Height,Solid);};
            if(!P.Outside || (P.Style==FMotelLayout::Breezeway && Side<0))
            {
                const double H=P.Style==FMotelLayout::Breezeway?330:281;
                SideBeam(P.Style==FMotelLayout::ServiceShutter?F::Dust:F::Plaster,H*.5,12,H,true);
                SideBeam(P.Style==FMotelLayout::ServiceShutter?F::Steel:F::Petrol,47,16,94);
                SideBeam(F::Walnut,6,18,12);SideBeam(F::Brass,96,18,4);
                if(P.Style==FMotelLayout::ServiceShutter)for(int Z:{173,192,207})SideBeam(F::Rust,Z,17,5);
            }
            else
            {
                SideBeam(Yard?F::Dust:F::Petrol,29,19,58,true);
                for(double Z:{78.,121.,163.,202.,244.})SideBeam(Yard?F::Steel:F::Walnut,Z,4,5,true);
                const int Posts=FMath::Max(1,FMath::CeilToInt(FVector::Dist2D(A,Bp)/130.));
                for(int Post=0;Post<Posts;++Post)
                {
                    const FVector Foot=FMath::Lerp(A,Bp,double(Post)/Posts);
                    B(Yard?F::Steel:F::Walnut,Foot+FVector(0,0,Yard?124:165),6,Yard?8:11,Yard?248:330,true);
                }
            }
        }
    }
    if(P.Style==FMotelLayout::Threshold)
    {
        const double D=FMath::Min(L*.62,128.);
        B(F::Walnut,At(D,0,.6),FMath::Min(88.,L*.55),P.HalfWidth*1.60,1.2);
        B(F::Brass,At(D,0,1.4),3,P.HalfWidth*1.60,1.);
        Lamp(At(D,62,225),FColor(255,199,129),69,474);
    }
    const FVector SpanStart=P.Path[1],SpanEnd=P.Path[P.Path.Num()-2];
    const FVector Along=(SpanEnd-SpanStart).GetSafeNormal2D();
    const double Span=FVector::Dist2D(SpanStart,SpanEnd);
    const FVector TowardRight=FVector::VectorPlaneProject(T,Along).GetSafeNormal2D();
    // Furniture uses distance along the actual side wall, including on west- and
    // south-facing links. Reserve the square landings for the opening gate leaves.
    const auto Wall=[&](double AlongWall,int Side,double Inset,double Z)
    {
        return SpanStart+Along*AlongWall+T*(Side*(P.Widths[1]+4.))-TowardRight*(Side*Inset)+FVector(0,0,Z);
    };
    const auto Panel=[&](F Finish,double Distance,int Side,double Inset,double Z,double Length,double Width,double H)
    {
        Box(Finish,Wall(Distance,Side,Inset,Z),{Length,Width,H},Along.Rotation());
    };
    if(P.Style==FMotelLayout::ServiceShutter)
    {
        for(double d=58;d<Span-28;d+=172)
        {
            Panel(F::Coal,d,1,10,166,14,7,20);
            Panel(F::Bulb,d,1,16,166,8,5,13);
        }
        B(F::Coal,At(P.GateDepth,0,260),34,196,33);
        Lamp(At(L*.62,0,239),FColor(179,208,194),94,625);
        if(Span>=237.)
        {
            const double D=Span*.5;
            for(int Z:{14,82,158})Panel(F::Walnut,D,-1,44,Z,142,58,7);
            for(int X:{-65,65})for(int Y:{-23,23})
                Panel(F::Steel,D+X,-1,44+Y,86,5,5,171);
            for(int k=0;k<5;++k)
            {
                const double X=D+(k%3-1)*43.;
                const double Z=k<3?34.:103.;
                Panel(k%2?F::Tobacco:F::Oak,X,-1,44,Z,38,38,32);
                Panel(F::Cream,X,-1,64,Z,15,2,9);
            }
            Lamp(Wall(D,-1,88,229),FColor(242,185,118),71,439);
        }
    }
    if(Porch)
    {
        const int Bays=FMath::FloorToInt((Span-26.)/190.);
        for(int i=0;i<Bays;++i)
        {
            const double d=(i+.5)*Span/Bays;
            const FVector Center=SpanStart+Along*d;
            B(F::Oak,Center+FVector(0,0,314),11,2*P.Widths[1]+10,17);
            Panel(F::Walnut,d-30,-1,9,105,84,9,210);
            Panel(F::Petrol,d-30,-1,15,103,74,4,197);
            Panel(F::Brass,d-58,-1,20,99,5,6,6);
            Panel(F::Walnut,d+43,-1,10,147,48,9,66);
            Panel(F::BlueGlass,d+43,-1,17,147,40,3,55);
            Panel(F::Cream,d+32,-1,20,147,11,3,52);
            Panel(F::Brass,d-31,-1,10,237,18,9,23);
            Panel(F::Bulb,d-31,-1,17,237,10,7,16);
            Lamp(Wall(d-31,-1,40,238),FColor(252,178,99),36,396);
        }
        Lamp(At(L*.53,35,236),FColor(157,196,216),106,793);
    }
    if(Yard)
    {
        // The service crossing connects two building entrances. Keep the walk clear
        // and attach its lighting to the inside of the actual fence line.
        for(int Side:{-1,1})
        {
            const double d=Span*(Side<0?.22:.77);
            Pipe(F::Steel,Wall(d,Side,0,2),Wall(d,Side,0,315),7);
            Pipe(F::Steel,Wall(d,Side,0,313),Wall(d,Side,37,313),6);
            Panel(F::Coal,d,Side,39,309,45,20,10);
            Panel(F::Bulb,d,Side,39,303,38,15,3);
            Lamp(Wall(d,Side,40,283),Side<0?FColor(250,180,107):FColor(166,196,211),139,895);
        }
        Lamp(At(L*.5,0,318),FColor(157,188,199),147,909);
    }
}
