#include "MotelNatureMesh.h"
#include "MotelNature.h"

namespace Timberline
{
    void FMesh::Tri(FVector A,FVector B,FVector D,FLinearColor Color)
    {
        Tri(A,B,D,Color,Color,Color,FVector::CrossProduct(B-A,D-A).GetSafeNormal());
    }
    void FMesh::Tri(FVector A,FVector B,FVector D,FLinearColor CA,FLinearColor CB,FLinearColor CD,FVector Normal)
    {
        const int I=V.Num();V.Append({A,B,D});N.Append({Normal,Normal,Normal});C.Append({CA,CB,CD});T.Append({I,I+2,I+1});
        for(FVector P:{A,B,D})UV.Add({(P.X+P.Z*.43)/180.,(P.Y+P.Z*.61)/180.});
    }
    void FMesh::Rod(FVector A,FVector B,double Radius,double Tip,FLinearColor Color,int Sides)
    {
        const FVector D=(B-A).GetSafeNormal(),E=D.GetAbs().Z>.86?FVector::ForwardVector:FVector::UpVector;
        const FVector X=FVector::CrossProduct(E,D).GetSafeNormal(),Y=FVector::CrossProduct(D,X);
        for(int I=0;I<Sides;++I){
            const double U=2.*PI*I/Sides,V2=2.*PI*(I+1)/Sides;
            const FVector M=X*FMath::Cos(U)+Y*FMath::Sin(U),Q=X*FMath::Cos(V2)+Y*FMath::Sin(V2);
            const auto Bark=Color*(.91f+.13f*float(I%3)/2.f);
            Tri(A+M*Radius,A+Q*Radius,B+M*Tip,Bark);
            Tri(A+Q*Radius,B+Q*Tip,B+M*Tip,Bark);
            if(Tip>3.)Tri(B,B+M*Tip,B+Q*Tip,Color*1.28f);
        }
    }
    FBox FMesh::Boulder(FRandomStream& S,FVector Center,FVector E,FLinearColor Color)
    {
        const int Count=9;FVector Rings[4][Count];
        FBox Bounds(ForceInit);
        const double Lean=S.FRandRange(-.18,.18),Angle=S.FRandRange(0,2.*PI);
        for(int I=0;I<Count;++I){
            const double A=Angle+I*2.*PI/Count+S.FRandRange(-.11,.11),J=S.FRandRange(.80,1.14);
            for(int H=0;H<4;++H){
                const double W=(H==0?.79:H==1?1.:H==2?.73:.33)*J*S.FRandRange(.93,1.07);
                const double Z=(H==0?-.41:H==1?.09:H==2?.70:.95)+S.FRandRange(-.10,.10);
                Rings[H][I]=Center+FVector((FMath::Cos(A)*W+Lean*H*.25)*E.X,FMath::Sin(A)*W*E.Y,Z*E.Z);
                Bounds+=Rings[H][I];
            }
        }
        const FVector Crown=Center+FVector(Lean*.6*E.X,0,E.Z*1.02);
        Bounds+=Crown;
        for(int I=0;I<Count;++I){
            const int J=(I+1)%Count;
            for(int H=0;H<3;++H){
                const auto Shade=Color*S.FRandRange(.85,1.10);
                Tri(Rings[H][I],Rings[H][J],Rings[H+1][I],Shade);
                Tri(Rings[H][J],Rings[H+1][J],Rings[H+1][I],Shade*S.FRandRange(.91,1.07));
            }
            Tri(Rings[3][I],Rings[3][J],Crown,Color*S.FRandRange(1.04,1.22));
        }
        return Bounds;
    }
    void FMesh::Pine(FRandomStream& S,FVector P,double H,bool Far)
    {
        const auto Bark=Tint(97,72,50);
        const auto Deep=Tint(S.RandRange(42,61),S.RandRange(78,98),S.RandRange(57,72));
        const auto Tips=FLinearColor::LerpUsingHSV(Deep,Tint(103,143,103),S.FRandRange(.26,.68));
        const FVector Lean(S.FRandRange(-.056,.056)*H,S.FRandRange(-.056,.056)*H,H);
        Rod(P,P+Lean,.022*H,.003*H,Bark,Far?5:7);
        const int Tiers=Far?7:11,Arms=Far?5:8;
        const double Start=S.FRandRange(.09,.23),Spread=H*S.FRandRange(.138,.214);
        double Angle=S.FRandRange(0,6.);
        for(int K=0;K<Tiers;++K){
            const double F=double(K)/Tiers,Z=Start+(1.-Start)*F;
            const FVector Hub=P+Lean*Z;Angle+=2.19;
            for(int I=0;I<Arms;++I){
                const double A=Angle+2.*PI*I/Arms+S.FRandRange(-.13,.13);
                const FVector D(FMath::Cos(A),FMath::Sin(A),0),W(-D.Y,D.X,0);
                const double L=Spread*FMath::Pow(1.-F,.75)*S.FRandRange(.79,1.13);
                const FVector Top=Hub+FVector(0,0,H*(Far?.14:.101)),Spine=Hub+D*L*.56+FVector(0,0,.021*H);
                const FVector Tip=Hub+D*L-FVector(0,0,L*.15);
                const FVector Left=Hub+D*L*.60+W*(L*.44)-FVector(0,0,H*.033);
                const FVector Right=Hub+D*L*.68-W*(L*.43)-FVector(0,0,H*.038);
                const auto Shade=FMath::Lerp(Deep,Tips,float(.21+.43*F+.26*S.FRand()));
                Tri(Top,Spine,Left,Shade);Tri(Top,Right,Spine,Shade*.94);
                Tri(Spine,Tip,Left,Shade*1.14);Tri(Spine,Right,Tip,Shade);
                if(!Far){
                    // Individual sprays break up the silhouette of each drooping whorl.
                    for(int J:{-1,1}){
                        const FVector At=Hub+D*L*(J>0?.43:.34);
                        const FVector Outer=At+(D*.51+W*J*.46)*L-FVector(0,0,L*.13);
                        Tri(At+FVector(0,0,H*.040),Outer,At+D*L*.40-FVector(0,0,L*.13),Shade*1.17);
                        for(int Needle=0;Needle<4;++Needle){
                            const double K2=(Needle+1)*.16;
                            const auto Stem=FMath::Lerp(At,Outer,K2);
                            const auto NeedleTip=Stem+(D*.29+W*(.14*J))*L-FVector(0,0,L*(.10+.09*K2));
                            const auto Width=(D*.12-W*J*.10)*L*(1.-.45*K2);
                            Tri(Stem-Width*.3,NeedleTip,Stem+Width,Shade*(1.12+.06*K2));
                        }
                    }
                }
            }
        }
    }
    void FMesh::Aspen(FRandomStream& S,FVector P,double H)
    {
        const auto Bark=Tint(192,191,162),Leaf=Tint(S.RandRange(128,174),S.RandRange(153,185),S.RandRange(68,83));
        const FVector End=P+FVector(S.FRandRange(-.09,.09)*H,S.FRandRange(-.09,.09)*H,H);
        Rod(P,End,H*.014,H*.003,Bark);
        for(int I=0;I<9;++I){
            const double F=.27+.065*I,A=I*2.39+S.FRandRange(-.3,.3);
            const FVector Base=FMath::Lerp(P,End,F),D(FMath::Cos(A),FMath::Sin(A),0);
            const FVector Tip=Base+(D*(.15+.050*S.FRand())+FVector(0,0,.14))*H;
            Rod(Base,Tip,H*.007,H*.002,Bark,5);
            Boulder(S,Tip,{H*.115,H*.116,H*.13},Leaf*S.FRandRange(.82,1.1));
            for(int J=0;J<9;++J){
                const FVector Q=Tip+FVector(S.FRandRange(-.14,.14),S.FRandRange(-.15,.15),S.FRandRange(-.06,.10))*H;
                const FVector X=D*H*.024,Y(-X.Y,X.X,H*.034);
                Tri(Q-X,Q+Y,Q+X,Leaf*S.FRandRange(.9,1.3));
            }
        }
        for(int I=0;I<9;++I){
            const FVector Q=FMath::Lerp(P,End,S.FRandRange(.08,.65));
            const FVector Out(S.FRandRange(-1,1),S.FRandRange(-1,1),0);
            Rod(Q+Out.GetSafeNormal()*(.011*H),Q+Out.GetSafeNormal()*(.012*H)+FVector(0,0,H*.008),H*.009,H*.005,Tint(92,96,89),5);
        }
    }
    void FMesh::Flowers(FRandomStream& S,FVector P,double Radius,bool Fern)
    {
        const int Clumps=Fern?10:25;
        for(int I=0;I<Clumps;++I){
            const double A=S.FRandRange(0,6.28),R=Radius*FMath::Sqrt(S.FRand()),H=S.FRandRange(24.,49.);
            const auto XY=P+FVector(R*FMath::Cos(A),R*FMath::Sin(A),0);
            const FVector At=(MountainTerrain?MountainGround(XY):Ground(XY))+FVector(0,0,1.);
            const FVector D(FMath::Cos(A),FMath::Sin(A),0),W(-D.Y,D.X,0);
            const auto Leaf=Tint(S.RandRange(55,84),S.RandRange(89,121),S.RandRange(42,63));
            for(int J=0;J<4;++J){const double Ang=J*PI*.49+A;
                const FVector Dir(FMath::Cos(Ang),FMath::Sin(Ang),0),Side(-Dir.Y,Dir.X,0);
                const FVector Crown=At+Dir*(H*.40)+FVector(0,0,H*.72),End=At+Dir*H*1.06+FVector(0,0,H*.52);
                Tri(At,Crown+Side*5,Crown-Side*5,Leaf);Tri(Crown-Side*5,Crown+Side*5,End,Leaf);
                if(Fern)for(int K=1;K<=4;++K){const FVector Q=FMath::Lerp(Crown,End,double(K)/6.);
                    for(int F:{-1,1})Tri(Q,Q+Side*(F*H*.29)+Dir*6.+FVector(0,0,-4),Q+Dir*8,Leaf);}
            }
            if(!Fern){const FVector Stem=At+FVector(0,0,H);
                Rod(At,Stem,1.25,.7,Leaf,3);
                const auto Petal=I%6?Tint(135,113,181):Tint(236,193,82);
                for(int J=0;J<5;++J){const FVector V2=Stem+FVector(0,0,3.6*J);
                    const double RW=5.7-.75*J;Tri(V2-W*RW,V2+D*RW+FVector(0,0,4.),V2+W*RW,Petal);}}
        }
    }
}
