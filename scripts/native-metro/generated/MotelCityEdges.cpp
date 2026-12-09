#include "MotelCity.h"
#include "MotelCityCountry.h"

namespace CityEdges
{
const FVector Up(0,0,1);
const FColor Ash(157,161,153),Ink(51,63,66),Slate(83,98,105),Ivory(227,224,200),Ochre(239,179,55);

// Distant blocks only occupy vacant grid cells. This also fills re-entrant
// corners without covering a playable street on the other side of a bend.
void Apartments(FCityMesh& M,FVector Base,double W,double D,double H,int Style)
{
    const FColor Render[]={Ivory,FColor(185,172,153),FColor(178,188,187),FColor(156,159,165)};
    const auto Finish=Render[Style%4];
    M.Box(Base+Up*(H*.5),{W,D,H},Finish);
    M.Box(Base+Up*(H+44.),{W*.43,D*.31,88},Ash);
    if(Style&1)M.Box(Base+FVector(W*.18,0,H+113.),{W*.09,D*.14,127},Slate);
    const int Floors=FMath::Max(1,FMath::FloorToInt(H/306.));
    for(int Axis=0;Axis<2;++Axis)for(int S:{-1,1}){
        const FVector Out(Axis?0.:S*1.,Axis?S*1.:0.,0.);
        const auto Along=Up.Cross(Out);
        const double Width=(Axis?W:D)*.81;
        const auto Wall=Base+Out*((Axis?D:W)*.5+1.);
        for(int K=0;K<Floors;++K){
            const auto C=Wall+Up*((K+.56)*H/Floors);
            const auto A=C-Along*(Width*.5),B=C+Along*(Width*.5);
            M.Quad(A-Up*57.,B-Up*57.,B+Up*57.,A+Up*57.,K%3?Slate:FColor(96,124,132));
        }
        if(Style&2)for(int K:{-1,1}){
            const auto C=Wall+Along*(Width*K*.24)+Out*2.;
            M.Quad(C-Along*26.,C+Along*26.,C+Along*26.+Up*H,C-Along*26.+Up*H,Finish);
        }
    }
}

// Three overlapping ridges, with a broad snow cone visible from some streets.
// All slopes start beyond the circumscribed city bounds, including on long seeds.
void Mountains(FCityMesh& M,FVector Center,double Radius,FRandomStream& Dice)
{
    const double Peak=Dice.FRand()*2.*PI;
    constexpr int Count=184;
    for(int Layer=0;Layer<3;++Layer){
        const double R=Radius*(1.+Layer*.21);
        const auto Rock=Layer==0?FColor(111,147,139):Layer==1?FColor(132,161,168):FColor(151,176,199);
        const auto Sun=Layer==0?FColor(133,160,140):Layer==1?FColor(148,178,178):FColor(167,194,209);
        struct FFacet{FVector Foot,Shoulder,Snow,Top;bool White;};
        TArray<FFacet> Points;
        for(int K=0;K<Count;++K){
            const double A=2.*PI*K/Count;
            const FVector D(FMath::Cos(A),FMath::Sin(A),0.);
            const double Wave=.017*FMath::Sin(8.*A+Layer)+.013*FMath::Cos(17.*A-Layer)+.006*FMath::Sin(33.*A);
            const double Distance=FMath::Abs(FMath::FindDeltaAngleRadians(A,Peak));
            const double Cone=Layer==2?FMath::Clamp(1.-Distance/.39,0.,.94):0.;
            const double H=.073+Layer*.043+Wave*(1.-Cone)+Dice.FRand()*.014+.31*Cone*Cone;
            const FVector Foot=Center+D*(R*(.98+.019*FMath::Sin(5.*A)))-Up*230.;
            const FVector Top=Center+D*(R*(1.16+.028*FMath::Cos(13.*A)))+Up*(R*H);
            const FVector Shoulder=FMath::Lerp(Foot,Top,.52)+D*(.022*R*FMath::Cos(21.*A));
            const double Snow=FMath::Clamp((.203+.022*FMath::Sin(74.*A))/H,.57,1.);
            Points.Add({Foot,Shoulder,FMath::Lerp(Foot,Top,Snow),Top,Snow<1.});
        }
        for(int K=0;K<Count;++K){
            const auto& A=Points[K];const auto& B=Points[(K+1)%Count];
            const bool Lit=A.Top.Z<B.Top.Z;
            M.Quad(B.Foot,A.Foot,A.Shoulder,B.Shoulder,Lit?Rock:Sun);
            M.Quad(B.Shoulder,A.Shoulder,A.Snow,B.Snow,Lit?Sun:Rock);
            if(A.White || B.White)M.Quad(B.Snow,A.Snow,A.Top,B.Top,Lit?FColor(245,244,226):FColor(200,222,235));
        }
    }
}
}

void DrawCityBackdrop(FCityMesh& M,const FMotelCity& City)
{
    using namespace CityEdges;
    if(City.Blocks.IsEmpty())return;
    const double L=City.X[0],R=City.X.Last(),B=City.Y[0],T=City.Y.Last();
    const FVector Center((L+R)*.5,(B+T)*.5,1430.);
    const double Radius=FVector2D(R-L,T-B).Size()*.53+20500.;
    FRandomStream Dice(City.Blocks[0].Seed^0x430fa23);
    auto Land=[&](double X0,double Y0,double X1,double Y1,FColor Color){
        M.Quad({X0,Y0,1430},{X1,Y0,1430},{X1,Y1,1430},{X0,Y1,1430},Color);
    };
    // Leave the active footprint open, especially the stairwell cutouts.
    const FColor Green(116,144,114);
    Land(L-2*Radius,B-2*Radius,L,T+2*Radius,Green);
    Land(R,B-2*Radius,R+2*Radius,T+2*Radius,Green);
    Land(L,B-2*Radius,R,B,Green);Land(L,T,R,T+2*Radius,Green);
    for(int I=0;I+1<City.X.Num();++I)for(int J=0;J+1<City.Y.Num();++J){
        if(City.Grid.Contains({I,J}))continue;
        const double X0=City.X[I],X1=City.X[I+1],Y0=City.Y[J],Y1=City.Y[J+1];
        bool Near=false;
        int Closest=INDEX_NONE,Best=99;
        for(int DX=-2;DX<=2;++DX)for(int DY=-2;DY<=2;++DY){
            if(const int* K=City.Grid.Find({I+DX,J+DY})){
                const int R2=DX*DX+DY*DY;
                Near|=R2<=2;
                if(R2<Best){Best=R2;Closest=*K;}
            }
        }
        if(Closest>=0 && City.Blocks[Closest].Rural()){
            DrawMountainCell(M,City,I,J,City.Blocks[Closest].District==ECityDistrict::Sakura,City.Blocks[0].Seed);
            continue;
        }
        const auto Shade=Dice.RandHelper(3)?Green:FColor(136,149,119);
        Land(X0,Y0,X1,Y1,Near?FColor(144,149,141):Shade);
        if(!Near){
            // A distant patchwork of residential and wooded slopes behind the first row.
            if(Dice.RandHelper(4))continue;
            const auto Peak=FVector((X0+X1)*.5,(Y0+Y1)*.5,1430.+Dice.RandRange(400,1850));
            const FVector A(X0,Y0,1430),C(X1,Y1,1430),D(X1,Y0,1430),E(X0,Y1,1430);
            M.Quad(A,D,Peak,Peak,Green);M.Quad(D,C,Peak,Peak,{102,134,113});
            M.Quad(C,E,Peak,Peak,Green);M.Quad(E,A,Peak,Peak,{126,151,111});
            continue;
        }
        const auto District=City.Blocks[Closest].District;
        const bool Core=District==ECityDistrict::Urban || District==ECityDistrict::Neon;
        const bool Tall=Core && Dice.RandHelper(3)!=0;
        for(int A=0;A<2;++A)for(int S=0;S<2;++S){
            const FVector P(FMath::Lerp(X0,X1,.27+.46*A),FMath::Lerp(Y0,Y1,.27+.46*S),1430.);
            const double W=(X1-X0)*Dice.FRandRange(.21f,.39f),D=(Y1-Y0)*Dice.FRandRange(.22f,.36f);
            const double Height=320.*Dice.RandRange(2,Tall?23:Core?9:4);
            const int Style=Dice.RandHelper(8);
            const uint32 Key=HashCombineFast(City.Blocks[Closest].Seed,GetTypeHash(P));
            const FVector Facing=(FVector(City.Blocks[Closest].Bounds.GetCenter(),1430.)-P).GetSafeNormal2D();
            const double Span=FMath::Min(W,D)*.86;
            if(Key%4==0 && M.Display(Core?TEXT("CityBlocks"):TEXT("Townhouses"),Key,P,Facing,{Span,Span,Core?10500.:1580.},1.6f))continue;
            Apartments(M,P,W,D,Height,Style);
        }
    }
    // Clusters of office towers rise behind the low-rise neighborhoods.
    for(int K=0;K<14;++K){
        const double A=2.*PI*(K+Dice.FRand()*.64)/14.;
        const FVector Out(FMath::Cos(A),FMath::Sin(A),0.),Side=Up.Cross(Out);
        const auto Hub=Center+Out*(Radius*.975);
        const FMotelCityBlock* Nearest=nullptr;
        double Best=DBL_MAX;
        for(const auto& Block:City.Blocks){
            const double D=Block.Bounds.ComputeSquaredDistanceToPoint(FVector2D(Hub));
            if(D<Best){Best=D;Nearest=&Block;}
        }
        if(Nearest && Nearest->Rural())continue;
        for(int I=-4;I<=4;++I){
            const double H=Dice.RandRange(3700,11400)*(1.-.12*FMath::Abs(I));
            const auto Foot=Hub+Side*(I*2310.)+Out*Dice.RandRange(-3100,3100);
            if(I==0 && Nearest && M.Display(TEXT("CityBlocks"),HashCombineFast(Nearest->Seed,K),Foot,-Out,{2180.,2180.,H},1.7f))continue;
            const FColor Glass=I%2?FColor(127,155,171):FColor(155,175,183);
            M.Box(Foot+Up*(H*.5),{2010,2230,H},Glass);
            M.Box(Foot+Up*(H+177.),{1430,1620,354},Glass);
            if(I==0)M.Box(Foot+Up*(H+805.),{68,68,1320},Slate);
        }
    }
    Mountains(M,Center,Radius,Dice);
}

void DrawCityEdges(FCityMesh& M,const FMotelCity& City,int Index)
{
    using namespace CityEdges;
    const auto& B=City.Blocks[Index];
    for(int Side=0;Side<4;++Side){
        if(!(B.Boundary&(1<<Side)))continue;
        if(B.Rural()){DrawCountryRim(M,B,Side);continue;}
        const int Axis=Side/2;
        const double Sign=Side%2?1.:-1.;
        const FVector Out(Axis?0.:Sign,Axis?Sign:0.,0.),Along=Up.Cross(-Out);
        const auto Half=B.Bounds.GetSize()*.5;
        const auto Edge=FVector(B.Bounds.GetCenter(),1500.)+Out*Half[Axis];
        const double Width=2.*Half[1-Axis];
        auto Part=[&](double U,double V,double H,double W,double D,double Z,FColor Color,bool Solid=false){
            M.Box(Edge+Along*U-Out*V+Up*H,Along.GetAbs()*W+Out.GetAbs()*D+Up*Z,Color,Solid);
        };
        const bool Timber=B.Park || B.Theme==2 || B.Theme==3;
        const FColor Cap=Timber?Ink:Slate,Face=Timber?Ivory:Ash,Wood(103,72,53);
        // A continuous collision wall. The foot extends to the scenery grade.
        Part(0,29,91,Width,58,334,Face,true);
        Part(0,33,28,Width,66,62,Slate);
        Part(0,34,261,Width,68,15,Cap);
        const int Bays=FMath::Max(1,FMath::RoundToInt(Width/438.));
        const double Pitch=Width/Bays;
        for(int K=0;K<Bays;++K){
            const double U=-Width*.5+Pitch*(K+.5);
            Part(U,61,154,Pitch-8.,6,182,Timber?Wood:FColor(144,151,150));
            if(!M.Detail)continue;
            if(Timber){
                for(int J=-6;J<=6;++J)Part(U+J*Pitch/14.,67,155,Pitch/28.,7,179,{147,103,66});
                Part(U,68,70,Pitch-4.,10,9,Cap);Part(U,68,239,Pitch-4.,10,9,Cap);
            }else{
                for(double Z:{107.,153.,199.})Part(U,65,Z,Pitch-10.,2,2,Slate);
                for(int S:{-1,1})for(double Z:{83.,222.})Part(U+S*Pitch*.4,65,Z,5,2,5,Slate);
            }
        }
        // Each neighboring street terminates in a recessed service shutter,
        // with an enamel no-entry roundel facing the approaching pedestrians.
        for(int End:{-1,1}){
            const int Street=2*(1-Axis)+((Along[1-Axis]*End)>0.?1:0);
            if(B.Road[Street]<=0.)continue;
            const double W=B.Road[Street]-15.,U=(Width-W)*.5*End;
            Part(U,74,117,W,4,232,Ink);
            Part(U,77,119,W-17.,3,219,Slate);
            Part(U,79,229,W,8,11,Ochre);
            if(!M.Detail)continue;
            for(int K=0;K<14;++K)Part(U,80,12.+K*15.,W-17.,2,2,Ink);
            const auto Mark=Edge+Along*U-Out*82.+Up*151.;
            for(int K=0;K<16;++K){
                auto Rim=[&](int N){const double A=2.*PI*N/16.;return Mark+(Along*FMath::Cos(A)+Up*FMath::Sin(A))*28.;};
                M.Quad(Mark,Rim(K),Rim(K+1),Mark,{199,48,43});
            }
            Part(U,84,151,40,2,9,Ivory);
        }
    }
}

