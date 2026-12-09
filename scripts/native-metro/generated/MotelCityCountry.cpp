#include "MotelCityCountry.h"

namespace Country
{
const FVector Z(0,0,1);
const FColor Bark(76,50,42),Slate(96,105,107),Stone(145,148,135),Moss(112,143,74),
    Jade(58,111,77),Pine(38,89,75),Fern(125,164,73),Sand(199,172,125),Ivory(252,239,212),
    Vermilion(183,53,34),Pink(248,170,196),Rose(210,100,139),Cloud(255,212,226);

FVector Rad(double A){return {FMath::Cos(A),FMath::Sin(A),0.};}
FColor Tone(FColor C,double V)
{
    auto Scale=[V](int X){return uint8(FMath::Clamp(int(X*V),0,255));};
    return {Scale(C.R),Scale(C.G),Scale(C.B)};
}

void Branch(FCityMesh& M,FVector A,FVector B,double Base,double Tip,FColor Tint)
{
    const auto Dir=(B-A).GetSafeNormal();
    const auto U=Dir.Cross(FMath::Abs(Dir.Z)>.9?FVector::ForwardVector:Z).GetSafeNormal(),V=Dir.Cross(U);
    const FVector Ring[]={U,V,-U,-V,U};
    for(int I=0;I<4;++I)M.Quad(A+Ring[I]*Base,A+Ring[I+1]*Base,B+Ring[I+1]*Tip,B+Ring[I]*Tip,Tint);
}

// Individual crowns have a darker lower skirt and a broken, sunlit top.
void Crown(FCityMesh& M,FVector P,double R,double H,FColor Tint,double A,int Count=6)
{
    const FVector High=P+Z*H+Rad(A)*R*.18,Low=P-Z*(H*.73);
    auto Point=[&](int I){
        I%=Count;
        return P+Rad(A+I*2.*PI/Count)*(R*(I%2?.91:1.08))+Z*(H*.16*FMath::Cos(A+I*4.1));
    };
    for(int I=0;I<Count;++I){
        const auto B=Point(I),C=Point(I+1);
        M.Quad(B,C,High,High,Tone(Tint,I%2?1.04:.98));
        M.Quad(C,B,Low,Low,Tone(Tint,I%2?.82:.90));
    }
}
void Frond(FCityMesh& M,FVector Foot,double Scale,FColor Tint,double Angle)
{
    for(int I=0;I<6;++I){
        const FVector D=Rad(Angle+I*2.4),Side=Z.Cross(D)*Scale*.16;
        const FVector Bend=Foot+(D*.45+Z*.59)*Scale;
        const FVector Tip=Foot+(D*.89+Z*(I%2?.39:.88))*Scale;
        M.Quad(Foot,Bend-Side,Tip,Bend+Side,Tone(Tint,.86+I*.055));
    }
}

void Cedar(FCityMesh& M,FVector P,int Seed,double H)
{
    FRandomStream Rand(Seed);
    const FColor Foliage=Rand.RandHelper(3)?Pine:Jade;
    const double A=Rand.FRand()*6.28,R=H*Rand.FRandRange(.132f,.202f);
    Branch(M,P-Z*3.,P+Z*(H*.92),H*.024,7.,Bark);
    const int Tiers=M.Detail?5:3;
    for(int Layer=0;Layer<Tiers;++Layer){
        const double T=double(Layer)/(Tiers-1);
        const FVector Base=P+Z*(H*(.36+.43*T));
        const double W=R*(1.-T*.63),Phase=A+Layer*2.39;
        const FVector Tip=Base+Z*(H*.215)+Rad(A)*(W*.14);
        const int N=M.Detail?10:6;
        auto Point=[&](int K){
            K%=N;
            const auto D=Rad(Phase+K*2.*PI/N);
            return Base+D*W*(K%2?.73:1.07)+Z*(W*(K%2?.27:-.14+.12*FMath::Sin(K+Phase)));
        };
        for(int I=0;I<N;++I){
            const auto B=Point(I),C=Point(I+1);
            M.Quad(B,C,Tip,Tip,Tone(Foliage,.84+T*.35+(I%2)*.06));
            M.Quad(C,B,Base+Z*(W*.18),Base+Z*(W*.18),Tone(Foliage,.66+T*.17));
            if(M.Detail && Layer<2 && !(I%2))Branch(M,Base+Z*47.,B+(Base-B)*.23,8.,2.,Bark);
        }
    }
}

void BlossomTree(FCityMesh& M,FVector P,int Seed,double H,bool Green)
{
    FRandomStream Rand(Seed);
    const double Angle=Rand.FRand()*6.28,R=H*Rand.FRandRange(.36f,.47f);
    const FColor Tints[]={Pink,Cloud,FColor(249,194,218),FColor(233,142,181)};
    const FColor Tint=Green?(Seed&1?Moss:Jade):Tints[Rand.RandHelper(4)];
    const FVector Fork=P+Rad(Angle)*22.+Z*237.,Heart=P+Z*(H*.81);
    Branch(M,P-Z*4.,Fork,31.,24.,Bark);
    Branch(M,Fork,Heart,23.,10.,Bark);
    Crown(M,Heart,R*.63,H*.24,Tint,Angle);
    for(int I=0;I<5;++I){
        const double A=Angle+I*2.4,Reach=R*(.58+.11*FMath::Cos(A*3.));
        const FVector D=Rad(A),Side=Z.Cross(D);
        const FVector Elbow=Fork+D*Reach*.49+Z*(62.+I*17.);
        const FVector Head=P+D*Reach+Z*(H*(.59+.043*I));
        Branch(M,Fork,Elbow,17.,12.,Bark);Branch(M,Elbow,Head,13.,4.,Bark);
        Crown(M,Head,R*.59,H*.17,Tone(Tint,.94+I*.019),A);
        if(!M.Detail)continue;
        for(int S:{-1,1}){
            const FVector Tip=Head+Side*(S*R*.32)+D*R*.23+Z*(S*26.);
            Branch(M,Elbow,Tip,7.,2.,Bark);
            Crown(M,Tip,R*.35,H*.117,Green?Tint:S>0?Cloud:Pink,A+S);
            for(int J=0;J<6;++J){
                const FVector Out=Rad(A+J*2.4);
                const FVector Flower=Tip+Out*R*.31-Z*(H*(J%2?.038:.016));
                const FVector U=Z.Cross(Out)*21.,V=Z*(J%2?13.:25.);
                M.Quad(Flower-U,Flower-V,Flower+U,Flower+V,Green?Fern:J%3?Cloud:Rose);
            }
        }
    }
}

// Distant stands use a small silhouette. No extra physics bodies are made
// beyond the walkable boundary, even when seen through a train window.
void Silhouette(FCityMesh& M,FVector P,double H,bool PinkTree,int Seed)
{
    const double R=H*(PinkTree?.41:.195),A=(Seed%29)*.218;
    const FVector Top=P+Z*H;
    for(int I=0;I<2;++I){
        const FVector Side=Rad(A+I*PI*.5)*(H*.021);
        M.Quad(P-Side,P+Side,Top+Side*.42,Top-Side*.42,Bark);
    }
    if(PinkTree){Crown(M,P+Z*(H*.74),R,H*.3,(Seed&1)?Pink:Cloud,A,5);return;}
    for(int I=0;I<5;++I){
        const auto A0=P+Z*H*.30+Rad(A+I*2.*PI/5)*R,A1=P+Z*H*.30+Rad(A+(I+1)*2.*PI/5)*R;
        M.Quad(A0,A1,Top,Top,I%2?Jade:Pine);
    }
}

// A raised outcrop has a nearly vertical, impassable foot. The collar is
// matched to the solid, so a visitor never walks inside a visual-only hill.
void Bluff(FCityMesh& M,FVector P,double R,double H,int Seed)
{
    M.Solids.Add({P+Z*H*.48,{R*1.78,R*1.78,H*.96},0.f});
    if(M.CollisionOnly)return;
    const FVector Peak=P+Z*H;
    auto Rim=[&](int I,double Level){
        I%=12;
        FVector D=Rad(I*PI/6.+PI/4.);
        D/=FMath::Max(FMath::Abs(D.X),FMath::Abs(D.Y));
        const double W=.95+.04*FMath::Sin(I*2.31+Seed%61);
        return P+D*(R*W*(1.-Level*.09))+Z*(Level*H*(.82+.07*FMath::Cos(double(I+Seed%53)))-6.);
    };
    for(int I=0;I<12;++I){
        const auto A=Rim(I,0),B=Rim(I+1,0),C=Rim(I+1,1),D=Rim(I,1);
        const auto E=FMath::Lerp(A,D,.53),F=FMath::Lerp(B,C,.53);
        M.Quad(A,B,F,E,I%3?Slate:Stone);M.Quad(E,F,C,D,I%2?Stone:Slate);
        M.Quad(D,C,Peak,Peak,I%2?Moss:Jade);
        if(M.Detail){
            Crown(M,FMath::Lerp(D,Peak,.19),R*.24,R*.16,I%2?Moss:Jade,I*1.45);
            Frond(M,A+Z*7.,54.,Fern,I*2.39);
        }
    }
    if(M.Skyline)Silhouette(M,Peak,960.,false,Seed);
    else Cedar(M,Peak,Seed,960.);
}

void Lantern(FCityMesh& M,FVector P)
{
    M.Box(P+Z*16.,{68,68,35},Slate,true);
    M.Box(P+Z*73.,{27,27,94},Stone,true);
    M.Box(P+Z*118.,{60,60,10},Slate);
    M.Box(P+Z*138.,{36,36,32},{255,218,142});
    if(M.Detail)for(int I:{-1,1})for(int J:{-1,1})M.Box(P+FVector(19.*I,19.*J,138.),{6,6,32},Slate);
    for(int I=0;I<4;++I)M.Box(P+Z*(159.+I*7.),{80.-17.*I,80.-17.*I,8},I?Stone:Slate);
    M.Box(P+Z*192.,{12,12,20},Slate);
}

double PathDistance(const TArray<FVector2D>& Lane,FVector2D P)
{
    double Best=DBL_MAX;
    for(int I=1;I<Lane.Num();++I){
        const auto A=Lane[I-1],V=Lane[I]-A;
        const double T=FMath::Clamp(FVector2D::DotProduct(P-A,V)/FMath::Max(V.SizeSquared(),1.),0.,1.);
        Best=FMath::Min(Best,(P-A-V*T).Size());
    }
    return Best;
}

double DistanceToLane(const FMotelCityBlock& B,FVector2D P)
{
    double Best=PathDistance(B.Lane,P);
    for(const auto& BranchPath:B.Branches)Best=FMath::Min(Best,PathDistance(BranchPath,P));
    return Best;
}

void Trail(FCityMesh& M,const FMotelCityBlock& B,const TArray<FVector2D>& Lane,int Layer,bool PinkTrail)
{
    if(M.CollisionOnly || Lane.Num()<2)return;
    const double W=B.LaneWidth;
    // The end sections meet adjoining paths squarely on the block edge.
    auto Rail=[&](int I){
        const FVector2D A=Lane[I],Prev=(A-Lane[FMath::Max(0,I-1)]).GetSafeNormal(),
            Next=(Lane[FMath::Min(I+1,Lane.Num()-1)]-A).GetSafeNormal();
        FVector2D D=(Prev+Next).GetSafeNormal();
        if(I==0 || I+1==Lane.Num()){
            if(FMath::Min(FMath::Abs(A.X-B.Bounds.Min.X),FMath::Abs(A.X-B.Bounds.Max.X))<.1)D={FMath::Sign(D.X),0};
            else if(FMath::Min(FMath::Abs(A.Y-B.Bounds.Min.Y),FMath::Abs(A.Y-B.Bounds.Max.Y))<.1)D={0,FMath::Sign(D.Y)};
        }
        return FVector2D(-D.Y,D.X);
    };
    const FColor Path=PinkTrail?FColor(210,179,152):Sand;
    FRandomStream Mark(B.Seed^0x34ba47);
    for(int I=1;I<Lane.Num();++I){
        const auto A=Lane[I-1],D=Lane[I]-A,U=Rail(I-1),V=Rail(I);
        auto At=[&](double T,double Offset,double Height){
            return FVector(A+D*T+FMath::Lerp(U,V,T)*Offset,1503.+Height+Layer*.7);
        };
        M.Quad(At(0,-W,0),At(1,-W,0),At(1,W,0),At(0,W,0),Path);
        for(int S:{-1,1}){
            const double Start=S>0?0.:1.,End=1.-Start;
            M.Quad(At(Start,S*W,0),At(End,S*W,0),At(End,S*(W+49.),-.45),At(Start,S*(W+49.),-.45),{153,154,100});
        }
        if(!M.Detail)continue;
        const int Steps=FMath::Max(1,FMath::RoundToInt(D.Size()/53.));
        for(int K=0;K<Steps;++K){
            const double T=(K+.5)/Steps;
            for(int S:{-1,1}){
                const auto Edge=At(T,S*W,0.);
                if(&Lane!=&B.Lane && PathDistance(B.Lane,FVector2D(Edge))<W+85.)continue;
                if(B.Branches.ContainsByPredicate([&](const auto& Other){return &Other!=&Lane && PathDistance(Other,FVector2D(Edge))<W+85.;}))continue;
                const double H=Mark.FRandRange(5,18);
                Crown(M,Edge,21.,H,K%3?Stone:Slate,Mark.FRand()*6.,4);
                if(Mark.FRand()<.62f)Frond(M,At(T,S*(W+37.),-1.),Mark.FRandRange(24,52),K%2?Fern:Jade,K*.39);
                // Fine petal drifts collect against the verge instead of
                // uniformly covering the path or the space in front of doors.
                const int Count=PinkTrail?7:2;
                for(int J=0;J<Count;++J){
                    const auto P=At((K+Mark.FRand())/Steps,S*W*(1.-FMath::Square(Mark.FRand())*.99),.51+.023*J);
                    const auto X=Rad(Mark.FRand()*6.28)*Mark.FRandRange(2,7),Y=Z.Cross(X)*.62;
                    M.Quad(P+X,P+Y,P-X,P-Y,PinkTrail?(J%2?Pink:Cloud):Tone(Path,.81));
                }
            }
        }
    }
}

struct FSite {FVector2D P;double Radius;};

// A few paths lead through a vermilion gateway. The raised roof ends,
// crossbeam, braided rope and paper streamers are visible from both sides.
void Gateway(FCityMesh& M,FVector O,FVector Across,double Half)
{
    const auto Forward=Z.Cross(Across);
    const float Yaw=Across.Rotation().Yaw;
    const FColor Ink(40,41,42),Cord(203,174,116);
    auto Part=[&](double X,double H,double W,double D,double Height,FColor Tint,bool Solid=false){
        M.Box(O+Across*X+Z*H,{W,D,Height},Tint,Solid,Yaw);
    };
    for(int S:{-1,1}){
        Part(S*Half,20,76,76,40,Slate,true);
        Part(S*Half,248,46,46,424,Vermilion,true);
        Part(S*Half,60,50,50,60,Ink);
        Part(S*Half,440,63,63,17,Ink);
        for(int K=0;K<3;++K){
            const double A=S*(Half+45.+K*31.);
            Part(A,453.+K*5.,32,66,25,Vermilion);
            Part(A,473.+K*5.,33,86,16,Ink);
        }
    }
    Part(0,366.,2*Half+138.,38,24,Vermilion);
    Part(0,410.,19,39,71,Vermilion);
    Part(0,453.,2*Half+60.,66,25,Vermilion);
    Part(0,473.,2*Half+60.,86,16,Ink);
    if(!M.Detail)return;
    auto Knot=[&](int I){
        const double T=I/6.-1.;
        return O+Across*(T*Half)+Z*(301.+42.*T*T);
    };
    for(int I=0;I<12;++I){
        Branch(M,Knot(I),Knot(I+1),4.,4.,Cord);
        if(!(I%2))continue;
        const auto P=Knot(I),U=Across*12.,V=Z*14.;
        M.Quad(P,P+U,P+U-V,P-V,Ivory);
        M.Quad(P-V,P+U-V,P-V*2.,P-U-V*2.,Ivory);
        M.Quad(P-U-V*2.,P-V*2.,P+U-V*3.+Forward*7.,P-V*3.+Forward*7.,Ivory);
    }
}

// Low tea beds occupy the wider gaps between houses. Keep rows below knee
// height so the alleys on both sides remain useful escape routes.
void TeaGarden(FCityMesh& M,FVector P,FVector D,bool Blossom,int Seed)
{
    if(M.CollisionOnly)return;
    const auto N=Z.Cross(D);
    const float Yaw=D.Rotation().Yaw;
    const FColor Earth(114,99,63),Leaf(86,139,55),Shoot(141,177,63);
    M.Box(P,{704,518,5},Earth,false,Yaw);
    for(int Side:{-1,1}){
        M.Box(P+N*(Side*256.),{704,13,16},Stone,false,Yaw);
        M.Box(P+D*(Side*345.),{14,508,16},Stone,false,Yaw);
    }
    FRandomStream R(Seed);
    for(int J=-2;J<=2;++J){
        const auto Row=P+N*(J*93.);
        const auto Tint=J%2?Leaf:Jade;
        M.Box(Row+Z*8.,{641,55,17},Tint,false,Yaw);
        if(M.Skyline)continue;
        for(int K=-8;K<=8;++K){
            const FVector Bush=Row+D*(K*37.)+Z*15.;
            Crown(M,Bush,41.,R.RandRange(17,28),K%3?Leaf:Shoot,J+K*.2,5);
            if(Blossom && M.Detail && R.RandHelper(5)==0)
                Crown(M,Bush+Z*19.,10.,8.,K%2?Rose:Cloud,K*.4,4);
        }
    }
}

// Match the offset front door on a house and the central entrance of a shop.
// Stop the stone approach at the public trail or station forecourt.
void Doorsteps(FCityMesh& M,const FMotelCity& City,const FMotelCityBlock& B,bool Blossom)
{
    if(M.Skyline || M.CollisionOnly)return;
    auto Yard=[&](FVector P){
        const FVector2D Q(P);
        if(!B.Bounds.ExpandBy(-100.).IsInside(Q) || DistanceToLane(B,Q)<B.LaneWidth+54.)return false;
        for(int Id:B.Exits)if(City.Exits[Id].Hole().ExpandBy(652.).IsInside(Q))return false;
        return true;
    };
    for(const auto& L:B.Lots){
        const auto D=L.Front,N=Z.Cross(D),Front=L.Center+D*(L.Depth*.5-106.);
        const float Yaw=D.Rotation().Yaw;
        const double Width=L.Shop?212.:123.;
        const double Door=L.Shop?0.:(L.Seed&1?1.:-1.)*(L.Width*.5-34.)*.48;
        for(int K=0;K<8;++K){
            const auto P=Front+N*Door+D*((L.Shop?27.:149.)+51.*K);
            if(!Yard(P))break;
            M.Box(P+Z*1.4,{46.,Width,4.3},K%3?FColor(165,158,137):FColor(183,179,157),false,Yaw);
        }
        const FVector P=Front+D*164.-N*Door;
        if(!L.Shop && Yard(P)){
            M.Box(P+Z*6.,{78,162,13},Slate,false,Yaw);
            for(int K=-1;K<=1;++K){
                const auto Bush=P+N*(K*45.)+Z*28.;
                Crown(M,Bush,47.,K?28.:43.,K?Jade:Pine,K*.35);
                if(M.Detail)for(int J=0;J<4;++J){
                    const auto Bloom=Bush+Rad(J*2.4+K)*27.+Z*(K?13.:22.);
                    Crown(M,Bloom,11.,8.,Blossom?Pink:Ivory,J*.42,4);
                }
            }
        }
    }
}

void Populate(FCityMesh& M,const FMotelCity& City,const FMotelCityBlock& B,bool Blossom)
{
    FRandomStream Dice(B.Seed^0x78ab7);
    TArray<FSite> Sites;
    auto Fits=[&](FVector2D P,double R,bool BesidePath){
        if(!B.Bounds.ExpandBy(-358.-R).IsInside(P))return false;
        if(B.Lane.IsEmpty()){
            const FBox2D Yard(B.Bounds.Min+FVector2D(B.Road[0],B.Road[2]),B.Bounds.Max-FVector2D(B.Road[1],B.Road[3]));
            if(!Yard.ExpandBy(-R-105.).IsInside(P))return false;
        }
        if(BesidePath && DistanceToLane(B,P)<B.LaneWidth+R+55.)return false;
        for(const auto& S:Sites)if((P-S.P).SizeSquared()<FMath::Square(R+S.Radius+75.))return false;
        for(const auto& L:B.Lots){
            const FVector D=FVector(P,1500.)-L.Center;
            const double X=FMath::Abs(D.Dot(Z.Cross(L.Front))),Y=FMath::Abs(D.Dot(L.Front));
            if(X<L.Width*.5+R+100. && Y<L.Depth*.5+R+90.)return false;
            if(X<R+197. && Y<L.Depth*.5+R+600.)return false;
        }
        for(int Id:B.Exits)if(City.Exits[Id].Hole().ExpandBy(795.+R).IsInside(P))return false;
        for(const auto& V:City.Bridges){
            const FVector Q(P,1500.);
            if(Q.Dot(V.Axis)>V.Start-6350.-R && Q.Dot(V.Axis)<V.End+6350.+R &&
                FMath::Abs(Q.Dot(V.Across)-V.Track)<R+615.)return false;
        }
        return true;
    };
    auto Reserve=[&](FVector2D P,double R){Sites.Add({P,R});};
    if(!B.Grove){
        Doorsteps(M,City,B,Blossom);
        FRandomStream Garden(B.Seed^0x4466a9);
        const int Count=Garden.RandRange(1,3);
        const FVector D=B.Lots.Num()?Z.Cross(B.Lots[0].Front):Rad((B.Seed&1)*PI*.5);
        for(int I=0,Placed=0;I<50 && Placed<Count;++I){
            const double U=Garden.FRand(),V=Garden.FRand();
            const auto P=B.Bounds.Min+B.Bounds.GetSize()*FVector2D(U,V);
            if(!Fits(P,447.,true))continue;
            Reserve(P,447.);
            TeaGarden(M,FVector(P,1501.5),D,Blossom,B.Seed^I);
            ++Placed;
        }
    }
    auto Tree=[&](FVector2D XY,int Seed,bool Flower,bool Broad){
        const FVector P(XY,1500.);
        FRandomStream Shape(Seed^0x019b217);
        const double H=Broad?Shape.RandRange(640,859):Shape.RandRange(972,1595);
        const double Trunk=Broad?49.:H*.038;
        M.Solids.Add({P+Z*116.,{Trunk,Trunk,240},0.f});
        if(M.CollisionOnly)return;
        if(M.Skyline){if((Seed&3)!=1)Silhouette(M,P,H,Flower,Seed);return;}
        if(Broad)BlossomTree(M,P,Seed,H,!Flower);else Cedar(M,P,Seed,H);
        const double Phase=Shape.FRand()*6.28;
        for(int K=0;K<6;++K){
            const FVector A=P+Rad(Phase+K*PI/3.)*87.,D=P+Rad(Phase+(K+1)*PI/3.)*87.;
            M.Quad(P+Z*14.,A+Z*1.8,D+Z*1.8,P+Z*14.,K%2?Jade:Moss);
        }
        if(!M.Detail)return;
        for(int I=0;I<5;++I){
            const FVector D=Rad(Phase+I*2.39),Q=P+D*Shape.RandRange(59,129);
            Frond(M,Q+Z*4.,Shape.RandRange(32,76),I%2?Fern:Jade,Phase+I);
            Branch(M,P+Z*42.,P+D*72.,14.,3.,Bark);
            if(Flower){
                for(int J=0;J<5;++J){
                    const FVector F=Q+D*Shape.RandRange(16,54)+Z*4.1;
                    const FVector V=Z.Cross(D)*4.;
                    M.Quad(F+D*7.,F+V,F-D*7.,F-V,J%2?Cloud:Pink);
                }
            }
        }
    };
    // Deliberate pairs give each recurring bend a landmark. The same seed
    // and clearances are used for distant geometry, near art and collision.
    double NextPair=Blossom?510.:850.;
    double Along=0.;
    const auto& Lane=B.Lane;
    if(B.Grove && (uint32(B.Seed)%5u<(Blossom?2u:1u))){
        // Reserve the opening before placing trees. On switchbacks, skip
        // any pair that would land in another part of the same trail.
        for(int I=1;I<Lane.Num();++I){
            const auto D=(Lane[I]-Lane[I-1]).GetSafeNormal();
            if(D.IsNearlyZero())continue;
            const FVector2D Right(-D.Y,D.X);
            const double Span=B.LaneWidth+83.;
            const auto P=(Lane[I]+Lane[I-1])*.5,A=P+Right*Span,C=P-Right*Span;
            if(!Fits(A,51.,false) || !Fits(C,51.,false) ||
               DistanceToLane(B,A)<B.LaneWidth+38. || DistanceToLane(B,C)<B.LaneWidth+38.)continue;
            Reserve(A,300.);Reserve(C,300.);
            Gateway(M,FVector(P,1500.),FVector(Right,0.),Span);
            break;
        }
    }
    for(int I=1;I<Lane.Num();++I){
        const auto A=Lane[I-1],D=Lane[I]-A;
        const double Length=D.Size();
        if(Length<1.)continue;
        const FVector2D Right(-D.Y/Length,D.X/Length);
        while(NextPair<Along+Length){
            const auto P=A+D*((NextPair-Along)/Length);
            for(int S:{-1,1}){
                const FVector2D T=P+Right*(S*(B.LaneWidth+Dice.RandRange(142,228)));
                if(!Fits(T,65.,true))continue;
                Reserve(T,146.);Tree(T,int(Dice.GetUnsignedInt()),Blossom,Blossom);
                if(Blossom && B.Grove){
                    const auto Light=P+Right*(S*(B.LaneWidth+78.))+D*(268./Length);
                    if(Fits(Light,33.,false) && DistanceToLane(B,Light)>B.LaneWidth+36.){
                        Reserve(Light,38.);if(!M.Skyline)Lantern(M,FVector(Light,1500.));
                    }
                }
            }
            NextPair+=Dice.RandRange(532,754);
        }
        Along+=Length;
    }
    auto RandomPoint=[&](){
        const double X=FMath::Lerp(B.Bounds.Min.X,B.Bounds.Max.X,double(Dice.FRand()));
        const double Y=FMath::Lerp(B.Bounds.Min.Y,B.Bounds.Max.Y,double(Dice.FRand()));
        return FVector2D(X,Y);
    };
    if(B.Grove && !Blossom){
        int Left=Dice.RandRange(2,5);
        for(int K=0;K<48 && Left>0;++K){
            const auto P=RandomPoint();const double R=Dice.RandRange(239,527);
            if(!Fits(P,R,true))continue;
            Reserve(P,R+48.);
            const double H=R*Dice.FRandRange(.74f,1.69f);
            Bluff(M,FVector(P,1500.),R,H,B.Seed^K);--Left;
        }
    }
    const int Limit=B.Grove?(Blossom?52:68):19;
    int Planted=0;
    for(int K=0;K<Limit*6 && Planted<Limit;++K){
        const auto P=RandomPoint();const double R=Dice.RandRange(122,194);
        if(!Fits(P,R,true))continue;
        const bool Flower=Blossom && Dice.RandHelper(9)!=0;
        const bool Broad=Flower || Dice.RandHelper(6)==0;
        Reserve(P,R);Tree(P,int(Dice.GetUnsignedInt()),Flower,Broad);++Planted;
    }
    if(!M.Detail)return;
    // Islands of ferns, low azaleas and field stones occupy the negative
    // space between trunks. They stay below stepping height in open lanes.
    for(int K=0;K<(B.Grove?214:82);++K){
        const auto P=RandomPoint();
        if(!Fits(P,23.,true))continue;
        const FVector Base(P,1502.);
        const double Angle=Dice.FRand()*6.28;
        if(K%4==0)Crown(M,Base,49.,28.,K%3?Slate:Stone,Angle,5);
        for(int J=0;J<4;++J){
            const auto Q=Base+Rad(Angle+J*2.4)*Dice.RandRange(24,84);
            Frond(M,Q,Dice.RandRange(21,52),J%2?Fern:Moss,Angle+J);
            if(Blossom && K%3==0)Crown(M,Q+Z*20.,16.,9.,J%2?Rose:Cloud,Angle,4);
        }
    }
}
}

void DrawCityCountry(FCityMesh& M,const FMotelCity& City,int Index)
{
    const auto& B=City.Blocks[Index];
    const bool Blossom=B.District==ECityDistrict::Sakura;
    if(!Blossom && B.District!=ECityDistrict::Forest)return;
    Country::Trail(M,B,B.Lane,0,Blossom);
    for(int I=0;I<B.Branches.Num();++I)Country::Trail(M,B,B.Branches[I],I+1,Blossom);
    Country::Populate(M,City,B,Blossom);
}

bool CityCountryView(const FMotelCityBlock& B,FVector& Eye,FVector& Look)
{
    const auto& Lane=B.Lane;
    if(!B.Grove || Lane.Num()<2)return false;
    double Best=-1.;
    for(int I=1;I<Lane.Num();++I){
        const FVector2D D=Lane[I]-Lane[I-1];
        if(D.Size()<Best)continue;
        Eye=FVector(Lane[I-1]+D*.07,1660.);
        Look=Eye+FVector(D.GetSafeNormal()*1020.,128.);
        Best=D.Size();
    }
    return Best>0.;
}

void DrawCountryRim(FCityMesh& M,const FMotelCityBlock& B,int Side)
{
    using namespace Country;
    const int Axis=Side/2;
    const double Sign=Side%2?1.:-1.;
    const FVector Out(Axis?0.:Sign,Axis?Sign:0.,0.),Along=Z.Cross(-Out);
    const FVector2D Half=B.Bounds.GetExtent();
    const FVector Edge=FVector(B.Bounds.GetCenter(),1500.)+Out*Half[Axis];
    const double Width=2.*Half[1-Axis];
    M.Solids.Add({Edge-Out*44.+Z*102.,Along.GetAbs()*Width+Out.GetAbs()*92.+Z*222.,0.f});
    if(M.CollisionOnly)return;
    // The boundary reads as an exposed stone bank at the foot of the hills.
    // Interlock the two courses so their joints never form a vertical seam.
    FRandomStream Dice(B.Seed^(Side*451));
    const int Count=FMath::Max(4,FMath::RoundToInt(Width/(M.Skyline?720.:290.)));
    const double Step=Width/Count;
    for(int I=0;I<Count;++I){
        const FVector P=Edge+Along*((I+.5)*Step-Width*.5);
        const double H=Dice.RandRange(188,265);
        const auto X=Along*(Step*.515),Y=Out*160.;
        const auto A=P-X-Out*91.-Z*87.,D=P+X-Out*91.-Z*87.;
        const auto C=P+X-Out*Dice.RandRange(43,89)+Z*H,E=P-X-Out*Dice.RandRange(56,89)+Z*(H*.89);
        M.Quad(A,D,C,E,I%2?Slate:Stone);
        M.Quad(E,C,C+Y,E+Y,Moss);
        M.Quad(D,D+Y,C+Y,C,Slate);M.Quad(A,E,E+Y,A+Y,Slate);
        if(M.Skyline)continue;
        Crown(M,P+Z*H,Step*.68,83.,I%3?Jade:Moss,I*.77);
        Crown(M,P-X*.84-Out*81.+Z*35.,95.,76.,Slate,I*.58);
        if(M.Detail){
            Frond(M,P-Out*119.,82.,Fern,I*.23);
            Frond(M,P+X*.63-Out*131.,63.,Moss,I*.37);
            if(B.District==ECityDistrict::Sakura && I%2==0)
                Crown(M,P+Z*(H+34.)-Out*72.,74.,39.,Pink,I*.71);
        }
    }
}

void DrawMountainCell(FCityMesh& M,const FMotelCity& City,int I,int J,bool Blossom,int Seed)
{
    using namespace Country;
    // Match the same global height field at adjacent cell edges. Height falls
    // to grade beside every active parcel, even on the inside of a bend.
    constexpr int N=7;
    FVector Points[N+1][N+1];
    const FVector2D Offset((Seed&255)*1.91,((uint32(Seed)>>8)&255)*1.61);
    for(int X=0;X<=N;++X)for(int Y=0;Y<=N;++Y){
        const FVector2D P(FMath::Lerp(City.X[I],City.X[I+1],X/double(N)),
                          FMath::Lerp(City.Y[J],City.Y[J+1],Y/double(N)));
        double Gap=14500.;
        for(int A=I-3;A<=I+3;++A)for(int B=J-3;B<=J+3;++B){
            if(const int* K=City.Grid.Find({A,B}))
                Gap=FMath::Min(Gap,FMath::Sqrt(City.Blocks[*K].Bounds.ComputeSquaredDistanceToPoint(P)));
        }
        const double Ridge=FMath::PerlinNoise2D(P/5900.+Offset);
        const double Fold=FMath::Abs(FMath::PerlinNoise2D(P/1660.-Offset));
        const double Height=Gap*(.42+.48*Ridge+.35*Fold)*(Blossom?.72:1.);
        Points[X][Y]=FVector(P,1430.+Height);
    }
    FRandomStream Dice(Seed^(I*71+J*912));
    auto Face=[&](FVector A,FVector B,FVector C){
        const double H=(A.Z+B.Z+C.Z)/3.;
        const auto Normal=(B-A).Cross(C-A).GetSafeNormal();
        const FColor Ground=H>6650.?FColor(225,233,240):H>4300.?Slate:
            Normal.Z<.77?Stone:H>2700.?Pine:Jade;
        M.Quad(A,B,C,C,Tone(Ground,.9+Dice.FRand()*.19));
        const int Count=H>5350.?0:H<3000.?1:Dice.RandHelper(2);
        for(int T=0;T<Count;++T){
            double U=Dice.FRand(),V=Dice.FRand();if(U+V>1.){U=1.-U;V=1.-V;}
            const FVector Foot=A+(B-A)*U+(C-A)*V;
            const bool Flower=Blossom && H<2750. && Dice.RandHelper(3)!=0;
            const int TreeSeed=int(Dice.GetUnsignedInt());
            Silhouette(M,Foot-Z*27.,Flower?Dice.RandRange(610,890):Dice.RandRange(780,1540),Flower,TreeSeed);
        }
    };
    for(int X=0;X<N;++X)for(int Y=0;Y<N;++Y){
        const auto A=Points[X][Y],B=Points[X+1][Y],C=Points[X+1][Y+1],D=Points[X][Y+1];
        Face(A,B,C);Face(A,C,D);
    }
    // Close exposed shoulders beside lower urban scenery. A neighboring
    // mountain cell meets the same sampled ridge, so no sky is visible below.
    auto Skirt=[&](FVector A,FVector B){
        M.Quad(A,B,{B.X,B.Y,1410.},{A.X,A.Y,1410.},Jade);
    };
    for(int K=0;K<N;++K){
        Skirt(Points[0][K],Points[0][K+1]);Skirt(Points[N][K+1],Points[N][K]);
        Skirt(Points[K+1][0],Points[K][0]);Skirt(Points[K][N],Points[K+1][N]);
    }
}

