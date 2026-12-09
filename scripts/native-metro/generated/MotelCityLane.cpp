#include "MotelCityLane.h"

namespace CityLane
{
using D=ECityDistrict;
const FVector Up(0,0,1);
const FColor Steel(58,66,74),Ivory(241,232,199),Gold(237,167,68),Cedar(120,73,50);
FVector2D Perp(FVector2D A){return {-A.Y,A.X};}
double ToRoad(FVector2D P,const TArray<FVector2D>& Path){
    double Best=1e20;
    for(int I=1;I<Path.Num();++I){
        const auto A=Path[I-1],V=Path[I]-A;
        Best=FMath::Min(Best,(P-A-V*FMath::Clamp((P-A).Dot(V)/V.SizeSquared(),0.,1.)).Size());
    }
    return Best;
}
bool Clear(const FMotelCityBlock& B,FVector2D P,double R,bool CheckRoad=true){
    if(!B.Bounds.ExpandBy(-R-170.).IsInside(P))return false;
    if(CheckRoad && ToRoad(P,B.Lane)<B.LaneWidth+R)return false;
    for(const auto& Branch:B.Branches)if(ToRoad(P,Branch)<B.LaneWidth+R+65.)return false;
    for(const auto& L:B.Lots){
        const FVector2D V=P-FVector2D(L.Center),Y(L.Front),X=Perp(Y);
        const double Along=FMath::Abs(V.Dot(X)),Across=FMath::Abs(V.Dot(Y));
        if(Along<L.Width*.5+R && Across<L.Depth*.5+R+30.)return false;
        if(Along<154.+R && Across<L.Depth*.5+460.+R)return false;
    }
    return true;
}
void Ribbon(FCityMesh& M,const FMotelCityBlock& B,const TArray<FVector2D>& Path,int Order)
{
    const bool Neon=B.District==D::Neon,Old=B.District==D::OldTown,Avenue=B.District==D::Urban;
    const double W=B.LaneWidth,H=1.5+Order*.24;
    TArray<FVector2D> Offsets;
    for(int I=0;I<Path.Num();++I){
        const auto A=(Path[FMath::Max(1,I)]-Path[FMath::Max(0,I-1)]).GetSafeNormal();
        const auto V=(Path[FMath::Min(I+1,Path.Num()-1)]-Path[FMath::Min(I,Path.Num()-2)]).GetSafeNormal();
        auto N=Perp((A+V).GetSafeNormal());
        N/=FMath::Max(.78,N.Dot(Perp(V)));
        if(I==0 || (I==Path.Num()-1 && !Order)){
            for(int Axis=0;Axis<2;++Axis)if(FMath::Min(FMath::Abs(Path[I][Axis]-B.Bounds.Min[Axis]),FMath::Abs(Path[I][Axis]-B.Bounds.Max[Axis]))<1.){
                N[Axis]=0.;N.Normalize();
            }
        }
        Offsets.Add(N);
    }
    auto Point=[&](int I,double T,double Offset,double Z){
        return FVector(FMath::Lerp(Path[I-1]+Offsets[I-1]*Offset,Path[I]+Offsets[I]*Offset,T),1500.+Z);
    };
    const FColor Asphalt=Neon?FColor(46,39,64):Old?FColor(138,125,109):FColor(76,82,91);
    for(int I=1;I<Path.Num();++I){
        const double Length=(Path[I]-Path[I-1]).Size();
        auto Band=[&](double L,double R,double A,double Z,double Lift,FColor C){
            M.Quad(Point(I,A,L,Lift),Point(I,Z,L,Lift),Point(I,Z,R,Lift),Point(I,A,R,Lift),C);
        };
        Band(-W,W,0,1,H,Asphalt);
        if(Order && I+1==Path.Num())continue;
        if(!Order){
            bool Junction=false;
            for(const auto& Branch:B.Branches)if(ToRoad((Path[I]+Path[I-1])*.5,Branch)<W*1.65)Junction=true;
            if(Junction)continue;
        }
        for(int S:{-1,1}){
            auto Border=[&](double A,double Z,double Height,FColor Color){
                Band(S<0?-Z:A,S<0?-A:Z,0,1,Height,Color);
            };
            Border(W-13,W,H+.04,Old?Cedar:Steel);
            Border(W-28,W-22,H+.065,Neon?FColor(224,91,142):Ivory);
            if(M.Detail && !Old && I%4==1){
                const double X=S*(W-7.);
                for(int K=0;K<8;++K)Band(X-6,X+6,.26+K*.021,.268+K*.021,H+.08,{137,141,139});
            }
        }
        if(Avenue && !Order)Band(-4,4,.12,.83,H+.07,Gold);
        if((Old || Neon) && M.Detail){
            const int Rows=FMath::Max(1,FMath::RoundToInt(Length/63.));
            for(int J=0;J<Rows;++J){
                const double T=double(J)/Rows;
                Band(-W+32,W-32,T,T+.016/Rows,H+.08,Old?Cedar:Steel);
                for(double K=-W+64+(J%2)*48;K<W-34;K+=96)
                    Band(K,K+1.4,T,T+1./Rows,H+.08,Old?Cedar:Steel);
            }
        }
    }
}

void Wire(FCityMesh& M,FVector A,FVector B,double Width,FColor Color){
    const auto Across=Up.Cross((B-A).GetSafeNormal())*Width;
    M.Quad(A-Up*Width,B-Up*Width,B+Up*Width,A+Up*Width,Color);
    M.Quad(A-Across,A+Across,B+Across,B-Across,Color);
}
void Furniture(FCityMesh& M,const FMotelCityBlock& B)
{
    const bool Neon=B.District==D::Neon,Old=B.District==D::OldTown,Home=B.District==D::Residential;
    const FColor Palette[]={{255,34,115},{55,227,255},{252,161,43},{185,81,255}};
    const FColor Accent=Palette[uint32(B.Seed)%4];
    const auto& Path=B.Lane;
    if(M.Skyline)return;
    for(int I=2;I<Path.Num()-1;I+=4){
        const auto U=(Path[I+1]-Path[I-1]).GetSafeNormal(),V=Perp(U);
        const double Yaw=FVector(U,0).Rotation().Yaw;
        const auto A=Path[I]+V*(B.LaneWidth-6.),Z=Path[I]-V*(B.LaneWidth-6.);
        if(!Clear(B,A,17,false) || !Clear(B,Z,17,false))continue;
        const bool Hang=Neon || Old;
        for(int S:{-1,1}){
            if(!Hang && S<0)continue;
            const FVector Base(S<0?A:Z,1500.);
            M.Box(Base+Up*182.,{11,11,364},Old?Cedar:Steel,true);
            M.Box(Base+Up*24.,{20,20,48},Steel);
            if(Neon)M.Neon(Base+Up*257.,{13,13,148},Accent);
            else if(!Old){
                M.Box(Base+Up*359.,{34,48,10},Steel,false,Yaw);
                M.Neon(Base+Up*353.,{29,42,3},Ivory,Yaw);
            }
        }
        if(!Hang)continue;
        auto String=[&](double T){return FVector(FMath::Lerp(A,Z,T),1856.-156.*T*(1.-T));};
        for(int J=0;J<10;++J)Wire(M,String(J*.1),String((J+1)*.1),1.35,Steel);
        for(int J=1;J<=7;++J){
            const FVector Q=String(J*.125);
            M.Box(Q-Up*6,{4,4,16},Steel);
            const FColor Tint=Neon?Palette[(J+I)%4]:J%2?FColor(245,66,24):Ivory;
            M.Neon(Q-Up*26,Neon?FVector(7,7,34.+(J%3)*13.):FVector(22,22,29),Tint,Yaw);
            if(!Neon)M.Box(Q-Up*42,{16,16,4},Cedar);
        }
    }
    // Small planted courts break up the spaces behind oblique building rows.
    // Keep door axes and the entire lane clear, including side junctions.
    FRandomStream Draw(B.Seed^0x3012ab);
    TArray<FVector2D> Used;
    for(int K=0;K<46 && Used.Num()<(Home?8:4);++K){
        const FVector2D P(B.Bounds.Min.X+Draw.FRand()*B.Bounds.GetSize().X,B.Bounds.Min.Y+Draw.FRand()*B.Bounds.GetSize().Y);
        if(!Clear(B,P,238.) || Used.ContainsByPredicate([&](auto Other){return (Other-P).Size()<820.;}))continue;
        Used.Add(P);const FVector Base(P,1500.);
        M.Box(Base+Up*24,{258,228,48},Home?Cedar:FColor(127,130,126),true);
        M.Box(Base+Up*49,{239,209,4},{84,113,69});
        CityTree(M,Base+Up*50,int(Draw.GetUnsignedInt()),Old || (Home && K%3==0));
        if(M.Detail)for(int Side:{-1,1})for(int J=-1;J<=1;++J)
            M.Box(Base+FVector(J*69.,Side*83.,61.),{53,33,25},J?FColor(78,120,63):FColor(117,151,77));
    }
}
}
void DrawCityLane(FCityMesh& M,const FMotelCity& City,int Index)
{
    const auto& B=City.Blocks[Index];
    CityLane::Ribbon(M,B,B.Lane,0);
    for(int J=0;J<B.Branches.Num();++J)CityLane::Ribbon(M,B,B.Branches[J],J+1);
    CityLane::Furniture(M,B);
}

