#include "MotelCityArcade.h"

namespace CityArcade
{
struct FStreet
{
    const FMotelCityBlock* Left=nullptr;
    const FMotelCityBlock* Right=nullptr;
    FVector Origin,Across,Along;
    double Width=0.,Start=0.,End=0.;
    uint32 Seed=0;
    FVector P(double X,double Y,double Z) const {return Origin+Across*X+Along*Y+FVector(0,0,Z);}
};

// Derive the same street from either adjoining block. Only the lower
// coordinate block owns the suspended decorations. Each sidewalk owns
// its own posts, including collision, as detail streams in on either side.
bool Select(const FMotelCity& City,int Index,int Side,FStreet& Street)
{
    const auto& Block=City.Blocks[Index];
    if(Block.Road[Side]<=0.)return false;
    const int Axis=Side/2,Other=1-Axis;
    const double Edge=(Side&1?Block.Bounds.Max:Block.Bounds.Min)[Axis];
    FVector2D Mid=Block.Bounds.GetCenter();
    Mid[Axis]=Edge;
    FVector2D Beyond=Mid;
    Beyond[Axis]+=(Side&1)?30.:-30.;
    const int Next=City.BlockAt(Beyond);
    if(!City.Blocks.IsValidIndex(Next) || Next==Index)return false;
    Street.Left=&City.Blocks[Side&1?Index:Next];
    Street.Right=&City.Blocks[Side&1?Next:Index];
    if(Street.Left->Lane.Num() || Street.Right->Lane.Num() || Street.Left->Rural() || Street.Right->Rural())return false;
    Street.Seed=HashCombineFast(uint32(Street.Left->Seed),uint32(Street.Right->Seed));
    const bool Traditional=Street.Left->Theme==1 || Street.Right->Theme==1;
    if(Street.Seed%100>=(Traditional?67u:40u))return false;
    Street.Origin=FVector(Mid,1500.);
    Street.Across=Axis?FVector::RightVector:FVector::ForwardVector;
    Street.Along=Axis?FVector::ForwardVector:FVector::RightVector;
    Street.Width=Block.Road[Side];
    Street.Start=Block.Bounds.Min[Other]-Mid[Other]+FMath::Max(Street.Left->Road[Other*2],Street.Right->Road[Other*2]);
    Street.End=Block.Bounds.Max[Other]-Mid[Other]-FMath::Max(Street.Left->Road[Other*2+1],Street.Right->Road[Other*2+1]);
    if(Street.End-Street.Start<2700.)return false;
    const FVector2D A(Street.P(-Street.Width-155.,Street.Start,0)),B(Street.P(Street.Width+155.,Street.End,0));
    const FBox2D Site(A,B);
    int Shops=0;
    for(const FMotelCityBlock* Row:{Street.Left,Street.Right}){
        const double Facing=Row==Street.Left?1.:-1.;
        for(const auto& Lot:Row->Lots)if(Lot.Shop && Lot.Front[Axis]*Facing>.9)++Shops;
        for(int E:Row->Exits)if(City.Exits[E].Hole().ExpandBy(680.).Intersect(Site))return false;
        for(const auto& Pier:Row->Piers)if(Site.ExpandBy(194.).IsInside(Pier))return false;
    }
    if(Shops<2)return false;
    for(const auto& Bridge:City.Bridges){
        const FVector First=Bridge.Axis*(Bridge.Start-6360.)+Bridge.Across*Bridge.Track;
        const FVector Last=Bridge.Axis*(Bridge.End+6360.)+Bridge.Across*Bridge.Track;
        FBox2D Corridor(ForceInit);
        Corridor+=FVector2D(First);Corridor+=FVector2D(Last);
        if(Corridor.ExpandBy(690.).Intersect(Site))return false;
    }
    return true;
}

const FColor Metal(39,54,62),Brass(229,174,75),Lamp(255,228,156),Cream(241,225,191);
const FColor Lacquer[]={FColor(177,51,38),FColor(29,111,100),FColor(42,79,131),FColor(142,50,89)};
const TCHAR* Titles[]={TEXT("TSUKI"),TEXT("KOMACHI"),TEXT("HINODE"),TEXT("SUZURAN"),TEXT("KIKU"),TEXT("AOI"),TEXT("UMENE"),TEXT("NISHIKI"),TEXT("SAKURA"),TEXT("MOMIJI"),TEXT("HIKARI"),TEXT("KASUMI")};

struct FBuilder
{
    FCityMesh& M;
    const FStreet& S;
    int Side;
    FColor Accent;
    bool Lanterns;
    double Post;

    FVector P(double X,double Y,double Z) const {return S.P(X,Y,Z);}
    void Box(double X,double Y,double Z,double W,double D,double H,FColor Color,bool Solid=false){
        M.Box(P(X,Y,Z),S.Across*W+S.Along*D+FVector(0,0,H),Color,Solid);
    }
    void Band(double L,double R,double A,double B,double Z,FColor C){
        if((R-L)*(S.Across.X-S.Across.Y)<0.)Swap(L,R);
        M.Quad(P(L,A,Z),P(R,A,Z),P(R,B,Z),P(L,B,Z),C);
    }
    void Paving(){
        const double W=S.Width,T=S.Start,B=S.End;
        Band(Side*W,0,T,B,1.17,{146,133,115});
        const int Rows=FMath::Max(2,FMath::RoundToInt((B-T)/105.));
        const double Pitch=(B-T)/Rows;
        const FColor Tile[]={FColor(205,191,167),FColor(224,211,186),FColor(195,174,144),FColor(212,196,167)};
        for(int I=0;I<Rows;++I){
            const double A=T+Pitch*I;
            const FColor C=Tile[(I/3+I%2+(S.Seed>>8))%4];
            Band(Side*(W-36.),Side*3.,A+1.,A+Pitch-1.,1.28,C);
            if(I%6==2){
                const double Y=A+Pitch*.5,X=Side*(W-69.);
                const double Step=S.Across.X>0.?23.:-23.;
                M.Quad(P(X-Step,Y,1.38),P(X,Y-23,1.38),P(X+Step,Y,1.38),P(X,Y+23,1.38),Accent);
            }
        }
        Band(Side*W,Side*(W-31.),T,B,1.32,Accent);
        Band(Side*(W-7.),Side*(W-11.),T,B,1.39,Brass);
        for(double Y:{T+15.,B-15.})Band(0,Side*W,Y-8.,Y+8.,1.4,Brass);
    }
    bool Open(double Y) const {
        const FVector At=P(0,Y,0);
        for(const FMotelCityBlock* Block:{S.Left,S.Right})for(const auto& Lot:Block->Lots){
            if(!Lot.Shop || FMath::Abs(Lot.Front.Dot(S.Across))<.9)continue;
            if(FMath::Abs((Lot.Center-At).Dot(S.Along))<149.)return false;
        }
        return true;
    }
    void Pillar(double Y,bool Gate){
        const double X=Post*Side,H=Gate?445.:396.,R=Gate?28.:16.;
        Box(X,Y,H*.5,R,R,H,Metal,true);
        Box(X,Y,29,R+15,R+15,56,{112,114,105});
        Box(X,Y,H-21,R+4,R+4,12,Brass);
        Box(X,Y,H+4,R+7,R+7,9,Accent);
        if(Gate){
            Box(X,Y,213,R+5,R+6,230,Accent);
            for(int D:{-1,1})Box(X,Y+D*(R*.5+4.),213,8,3,206,Lamp);
        }
    }
    void Arch(double Y){
        auto Arc=[&](double T,double Dy,double Rise){return P(Post*T,Y+Dy,435.+112.*(1.-T*T)+Rise);};
        for(int I=-7;I<7;++I){
            const double A=I/7.,B=(I+1)/7.;
            for(int D:{-1,1}){
                const double V=D*15.;
                M.Quad(Arc(A,V,0),Arc(B,V,0),Arc(B,V,32),Arc(A,V,32),Accent);
                M.Quad(Arc(A,V,32),Arc(B,V,32),Arc(B,V,38),Arc(A,V,38),Brass);
                if(M.Detail)Box(Post*(A+B)*.5,Y+D*16.,445.+112.*(1.-A*B),6,4,6,Lamp);
            }
            for(double Z:{0.,38.})M.Quad(Arc(A,-15,Z),Arc(A,15,Z),Arc(B,15,Z),Arc(B,-15,Z),Metal);
        }
        Box(0,Y,401,2*Post,16,14,Brass);
        Box(0,Y,442,Post*1.52,35,105,Brass);
        Box(0,Y,442,Post*1.48,39,95,Accent);
        for(int K:{-1,1})Box(K*Post*.59,Y,515,7,8,70,Metal);
        Box(0,Y,534,72,19,72,Accent);
        if(!M.Detail)return;
        const FString Title=FString(Titles[(S.Seed>>10)%UE_ARRAY_COUNT(Titles)])+(Lanterns?TEXT("  YOKOCHO"):TEXT("  GINZA"));
        for(int D:{-1,1}){
            M.Sign(P(0,Y+D*21.,453),S.Along*D,1.36*Post,48,Title,Cream);
            M.Sign(P(0,Y+D*21.,413),S.Along*D,Post,16,TEXT("S H O P P I N G   S T R E E T"),Lamp);
            for(int I=0;I<8;++I){
                auto Petal=[&](double T,double Radius){return P(Radius*FMath::Sin(T),Y+D*12.,534.+Radius*FMath::Cos(T));};
                M.Quad(Petal(I*PI/4.,6),Petal((I+.3)*PI/4.,26),Petal((I+.5)*PI/4.,29),Petal((I+.7)*PI/4.,26),Brass);
            }
        }
    }
    void Festoon(double Y,int Row){
        const int N=S.Width>300.?13:9;
        auto Line=[&](double T,double H){return P(Post*T,Y,319.+75.*T*T+H);};
        for(int I=0;I<=N;++I){
            const double A=2.*I/(N+1)-1.,B=2.*(I+1)/(N+1)-1.;
            M.Quad(Line(A,0),Line(B,0),Line(B,2.4),Line(A,2.4),Metal);
            if(!I)continue;
            const double X=Post*A,Z=319.+75.*A*A;
            const FColor C=(I+Row)%3?Accent:Lamp;
            if(Lanterns){
                Box(X,Y,Z-7,5,5,14,Metal);
                Box(X,Y,Z-31,31,31,37,C);
                Box(X,Y,Z-53,19,19,7,Metal);
                if(M.Detail){
                    Box(X,Y,Z-13,24,24,6,Metal);
                    Box(X,Y,Z-31,32,32,3,C==Lamp?Brass:Lamp);
                    Box(X,Y,Z-61,3,3,11,Brass);
                }
            }else{
                const FVector L=P(X-21,Y,Z),R=P(X+21,Y,Z);
                const FVector Tip=P(X+4,Y+7, Z-64);
                M.Quad(L,R,Tip,Tip,C);
                if(M.Detail)for(int D:{-1,1}){
                    const double V=Y+D*4.;
                    M.Quad(P(X-8,V,Z-17),P(X,V,Z-25),P(X+8,V,Z-17),P(X,V,Z-9),Brass);
                }
            }
        }
    }
    void Draw(){
        Paving();
        const double A=S.Start+582.,B=S.End-582.;
        const int Count=FMath::Clamp(FMath::RoundToInt((B-A)/742.),3,10);
        for(int I=0;I<=Count;++I){
            const bool Gate=I==0 || I==Count;
            const double Target=A+(B-A)*I/Count;
            double Y=Target;
            for(double Shift:{0.,92.,-92.,173.,-173.,242.,-242.}){
                if(Open(Target+Shift)){Y=Target+Shift;break;}
            }
            Pillar(Y,Gate);
            if(Side>0)continue;
            if(Gate)Arch(Y);else Festoon(Y,I);
        }
    }
};
}

bool IsCityArcade(const FMotelCity& City,int Index,int Side)
{
    CityArcade::FStreet Street;
    return CityArcade::Select(City,Index,Side,Street);
}

void DrawCityArcade(FCityMesh& M,const FMotelCity& City,int Index)
{
    for(int Side=0;Side<4;++Side){
        CityArcade::FStreet Street;
        if(!CityArcade::Select(City,Index,Side,Street))continue;
        CityArcade::FBuilder Builder{M,Street,(Side&1)?-1:1,CityArcade::Lacquer[(Street.Seed>>7)%4],
            (Street.Seed&0x10000u)!=0,Street.Width+77.};
        Builder.Draw();
    }
}

