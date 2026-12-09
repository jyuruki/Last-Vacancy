#include "MotelCity.h"
#include "MotelCityArcade.h"

namespace CityFurniture
{
const FColor Ink(38,43,49),Chrome(179,189,188),Pearl(231,228,211),Glass(52,81,95),
    Gold(244,185,57),Red(207,55,47),Aqua(61,148,151),Paper(253,244,197),Concrete(134,133,124);
const FColor Paint[]={Pearl,Chrome,Pearl,FColor(118,169,170),FColor(63,90,124),Red,FColor(235,182,113),FColor(153,165,119),Ink};
struct FEdge
{
    FCityMesh& M;
    // Along the curb, inward from the curb, height above the sidewalk.
    FVector O,X,Y;
    FVector P(double A,double B,double H) const {return O+X*A+Y*B+FVector(0,0,H);}
    void Box(double A,double B,double H,double W,double D,double Z,FColor Color,bool Solid=false){
        M.Box(P(A,B,H),X.GetAbs()*W+Y.GetAbs()*D+FVector(0,0,Z),Color,Solid);
    }
    void Bar(FVector A,FVector B,double R,FColor Color){
        FVector U,V;
        (B-A).GetSafeNormal().FindBestAxisVectors(U,V);
        U*=R;V*=R;
        M.Quad(A+U,B+U,B-U,A-U,Color);
        M.Quad(A+V,B+V,B-V,A-V,Color);
    }
    void Wheel(double A,double B,double H,double R,bool Bike){
        const FVector O1=P(A,B,H);
        auto Radial=[&](int I){return X*FMath::Cos(I*PI/6.)+FVector::UpVector*FMath::Sin(I*PI/6.);};
        for(int I=0;I<12;++I){
            const FVector U=Radial(I),V=Radial(I+1);
            if(Bike){
                M.Quad(O1+U*R,O1+V*R,O1+V*(R-4.),O1+U*(R-4.),Ink);
                if(M.Detail && I%2==0)M.Quad(O1,O1+U*(R-3.),O1+U*(R-3.)+V,O1+V,Chrome);
            }else{
                const FVector N=Y*(B<-100.?-1.:1.);
                M.Quad(O1+U*R,O1+V*R,O1,O1,Ink);
                M.Quad(O1+U*R,O1+V*R,O1+V*R-N*17.,O1+U*R-N*17.,Ink);
                M.Quad(O1+N+U*(R*.56),O1+N+V*(R*.56),O1+N,O1+N,Chrome);
            }
        }
    }
    void Car(double A,int Seed,int Theme);
    void Cycle(double A,int Seed);
    void Machine(double A,int Seed);
    void Poster(double A,int Seed);
    void Lamp(double A,bool Utility);
    void Cable(double A,double B);
};

void FEdge::Car(double A,int Seed,int Theme)
{
    FRandomStream Rand(Seed);
    const int Model=Rand.RandHelper(5);
    const bool Truck=Model==0 || (Theme==4 && Model==1),Taxi=Model==2,Van=Model==3;
    const FColor Body=Truck?Pearl:Taxi?(Seed&1?Ink:FColor(42,110,92)):Paint[Rand.RandHelper(UE_ARRAY_COUNT(Paint))];
    const double L=Taxi?224.:Van?201.:171.,R=82.,B=-115.,Top=Truck?173.:Van?192.:Taxi?150.:162.;
    const double Nose=Truck?L-12.:Van?L-22.:L-68.,Tail=Truck?L-136.:Taxi?-L+74.:-L+15.;
    // The separate collision pass retains the vehicle footprint on all clients.
    if(!Taxi && (Truck || (Seed&4)) && M.Display(TEXT("RoadFleet"),Seed,P(A,B,0),X,{2*L,184.,235.},1.12f))return;
    Box(A,B,54,L*2.,2*R,68,Body,true);
    Box(A+(Nose+Tail)*.5,B,(Top+82.)*.5,Nose-Tail,2*R-9.,Top-82.,Glass,true);
    Box(A+(Nose+Tail)*.5,B,Top,Nose-Tail+4.,2*R-5.,10,Body);
    if(Truck){
        Box(A-70,B,111,L*2.-147.,2*R,143,Chrome,true);
        Box(A+L-73,B,179,122,2*R-6.,9,Pearl);
    }
    if(Taxi)Box(A,B,Top+15,23,57,21,Paper);
    for(int S:{-1,1}){
        const double YSide=B+S*(R-3.);
        for(int End:{-1,1}){
            const double Axle=A+End*(L-64.);
            if(M.Detail)Wheel(Axle,B+S*(R+3.),28,30,false);
            else Box(Axle,B+S*(R-8.),27,55,20,56,Ink);
            Box(A+End*L,B+S*53.,69,4,42,19,End>0?Paper:Red);
        }
        if(Truck)Box(A-70,B+S*(R+1.),126,L*2.-147.,3,17,Aqua);
        if(Taxi)Box(A,B+S*(R+1.),75,2*L-5.,4,7,Gold);
        if(!M.Detail)continue;
        for(double Post:{Nose-3.,Tail+3.,(Nose+Tail)*.5})
            Box(A+Post,YSide,(Top+88.)*.5,9,8,Top-88.,Body);
        Box(A+Nose-11.,B+S*89.,102,17,19,12,Body);
        Box(A+Tail+23.,YSide+S*5.,79,21,3,4,Chrome);
        Box(A+S*(L+3.),B,41,6,139,7,Ink);
        Box(A+S*(L+8.),B,52,4,35,19,Truck?Gold:Pearl);
        Box(A+S*(L+10.),B,53,1,23,4,Ink);
    }
    if(M.Detail){
        Box(A+L+2.,B,71,4,53,16,Ink);
        Box(A+L+5.,B,71,3,49,3,Chrome);
        if(Truck)Box(A-L-1.,B,122,6,4,107,Ink);
    }
}

void FEdge::Cycle(double A,int Seed)
{
    const FColor Body=Paint[uint32(Seed)%UE_ARRAY_COUNT(Paint)];
    const double B=87.;
    if(uint32(Seed)%5==1 && M.Display(TEXT("Street"),Seed,P(A,B,0),-Y,{53,197,52},1.f,TEXT("FivePlaceCycleRack")))return;
    const bool Classic=(uint32(Seed)%6)==0;
    if(M.Display(Classic?TEXT("Street"):TEXT("SmallWheels"),Seed,P(A,B,0),-Y,{77,186,148},1.f,Classic?TEXT("StepThroughShoppingCycle"):nullptr))return;
    Box(A,B,8,102,19,16,Concrete,true);
    Wheel(A-54,B,34,34,true);Wheel(A+54,B,34,34,true);
    const FVector Rear=P(A-54,B,34),Front=P(A+54,B,34),Crank=P(A,B,34),Seat=P(A-14,B,81),Head=P(A+38,B,83);
    Bar(Rear,Crank,2.5,Body);Bar(Rear,Seat,2.5,Body);Bar(Seat,Crank,3,Body);
    Bar(Crank,Head,3,Body);Bar(Head,Front,2.7,Chrome);Bar(Seat,Head,2,Body);
    Bar(Head,P(A+35,B,110),2.2,Chrome);
    Box(A+35,B,110,4,53,4,Ink);
    Box(A-14,B,84,24,15,6,Ink);
    if(M.Detail){
        Box(A+60,B,88,34,35,21,Concrete);
        Box(A+60,B,99,30,31,2,Ink);
        Box(A-55,B,72,40,20,3,Chrome);
        Bar(Rear,P(A-67,B,71),1.5,Chrome);
    }
}

void FEdge::Machine(double A,int Seed)
{
    const FColor Body=Seed&1?Red:Seed&2?FColor(43,93,156):Pearl;
    if(uint32(Seed)%3==2 && M.Display(TEXT("Street"),Seed,P(A,95,0),-Y,{82,147,205},1.f,TEXT("CoveredRefusePoint|CeramicRoofWall")))return;
    if((Seed&1) && M.Display(TEXT("Market"),Seed,P(A,95,0),-Y,{81,125,198},1.15f,TEXT("DrinkVendingMachine")))return;
    Box(A,95,91,119,67,182,Body,true);
    Box(A,60,133,106,5,75,Paper);
    Box(A,60,32,79,4,19,Ink);
    if(!M.Detail)return;
    Box(A+42,59,77,19,4,26,Ink);
    Box(A+42,56,80,12,2,3,Aqua);
    for(int J=0;J<3;++J){
        Box(A,57,98.+J*24.,101,2,6,Ink);
        for(int K=-4;K<=4;++K){
            const FColor C=Paint[(uint32(Seed)+uint32(11+K+J*2))%UE_ARRAY_COUNT(Paint)];
            Box(A+K*11.,56.,110.+J*24.,7,3,15,C);
            Box(A+K*11.,56.,98.+J*24.,5,1,2,Aqua);
        }
    }
    M.Sign(P(A-12,59,75),-Y,66,15,TEXT("COLD / HOT"),Body==Pearl?Ink:Paper);
}

void FEdge::Poster(double A,int Seed)
{
    if((Seed&3)==0 && M.Display(TEXT("Transit"),Seed,P(A,92,0),-Y,{65,132,236},1.f,TEXT("BusStopTimetable")))return;
    if((Seed&3)==3 && M.Display(TEXT("Street"),Seed,P(A,92,0),-Y,{67,135,195},1.f,TEXT("StripedCurbBarrier|FoldingRoadDetour")))return;
    if((Seed&3)==1 && M.Display(TEXT("RailDistrict"),Seed,P(A,92,0),-Y,{72,144,233},1.1f,TEXT("PlatformTime|RailMap|ArrivalDisplay|HelpTerminal|TransferGuide")))return;
    if((Seed&3)==2 && M.Display(TEXT("Street"),Seed,P(A,92,0),-Y,{72,144,233},1.1f,TEXT("CornerPostBox|NeighborhoodNoticeCase|TaxiRankTotem")))return;
    Box(A,92,19,124,37,38,Concrete,true);
    Box(A,92,122,116,17,184,Ink,true);
    Box(A,92,216,121,22,6,Chrome);
    if(!M.Detail)return;
    for(int S:{-1,1}){
        const int Pick=int((uint32(Seed)+(S>0?4u:0u))%12);
        M.Print(P(A,92+10*S,126),S*Y,104,157,FString::Printf(TEXT("Poster%d"),Pick));
    }
}

void FEdge::Lamp(double A,bool Utility)
{
    const double H=Utility?832.:460.;
    // Keep the utility wire anchored at its original height, with the
    // transformer replacing the concrete post on the far end of each run.
    if(Utility && A>0 && M.Display(TEXT("Street"),0,P(A,84,0),X,{66,216,782},1.13f,TEXT("UtilityTransformerPole"))){
        Box(A,84,762,14,154,11,Ink);
        return;
    }
    if(!Utility && A<0 && M.Display(TEXT("Street"),0,P(A,84,0),X,{54,93,330},1.f,TEXT("CurbMirror")))return;
    Box(A,84,H*.5,Utility?24:13,Utility?24:13,H,Utility?Concrete:Ink,true);
    Box(A,84,28,29,29,56,Concrete);
    if(Utility){
        Box(A,84,749,14,154,11,Ink);
        if(M.Detail){
            Box(A,114,623,45,47,81,Chrome);
            for(int S=-1;S<=1;++S)Box(A,84+S*66,763,14,14,20,Pearl);
            for(int I=0;I<3;++I)Box(A,84,90+I*19,26,26,10,Gold);
        }
    }else{
        Box(A,32,452,10,117,9,Ink);
        Box(A,-18,446,36,66,12,Ink);
        Box(A,-18,439,30,59,3,Paper);
    }
}

void FEdge::Cable(double A,double B)
{
    for(int K=-1;K<=1;++K){
        auto Point=[&](double T){return P(A+(B-A)*T,84+K*66.,766.-204.*T*(1.-T));};
        const int N=M.Detail?12:5;
        for(int I=0;I<N;++I)Bar(Point(double(I)/N),Point(double(I+1)/N),1.7,Ink);
    }
}
}

void DrawCityFurniture(FCityMesh& M,const FMotelCity& City,int Index)
{
    using CityFurniture::Ink;
    const auto& Block=City.Blocks[Index];
    const auto Center=Block.Bounds.GetCenter(),Half=Block.Bounds.GetSize()*.5;
    // Hold back from crossings and door axes. A street can have two rows
    // of parked vehicles only on the wide avenues, keeping a clear lane.
    for(int Side=0;Side<4;++Side){
        const double Radius=Block.Road[Side];
        if(Radius<1. || IsCityArcade(City,Index,Side))continue;
        const FVector In=(Side<2?FVector::ForwardVector:FVector::RightVector)*(Side&1?-1.:1.);
        const FVector Along=FVector::CrossProduct(In,FVector::UpVector);
        const double Span=Half[1-Side/2]-1120.;
        if(Span<510.)continue;
        const FVector Base=FVector(Center,1501.5)-In*(Half[Side/2]-Radius);
        CityFurniture::FEdge Edge{M,Base,Along,In};
        auto Clear=[&](double A,double B,double Width,double Depth,bool Tall){
            const FVector P=Edge.P(A,B,0);
            const FVector2D C(P),Ext(Along.GetAbs()*Width+In.GetAbs()*Depth);
            const FBox2D Foot(C-Ext,C+Ext);
            for(int E:Block.Exits)if(City.Exits[E].Hole().ExpandBy(590.).Intersect(Foot))return false;
            for(const auto& Pillar:Block.Piers)if(Foot.ExpandBy(165.).IsInside(Pillar))return false;
            for(const auto& Lot:Block.Lots){
                if(!Lot.Shop || FMath::Abs(Lot.Front.Dot(In))<.5)continue;
                const FVector Delta=Lot.Center-P;
                if(FMath::Abs(Delta.Dot(Along))<Width+172. && FMath::Abs(Delta.Dot(In))<Lot.Depth*.5+680.)return false;
            }
            if(Tall)for(const auto& Bridge:City.Bridges){
                const double S=Bridge.Axis.Dot(P);
                if(S>=Bridge.Start-1500. && S<=Bridge.End+1500. && FMath::Abs(Bridge.Across.Dot(P)-Bridge.Track)<1000.)return false;
            }
            return true;
        };
        FRandomStream Rand(HashCombineFast(uint32(Block.Seed),uint32(Side+1)));
        const bool Utility=Side%2==0 && (Block.Theme==1 || Block.Theme==2 || Block.Theme==4 || Rand.FRand()<.21f)
            && Clear(-Span,84,42,50,true) && Clear(Span,84,42,50,true) && Clear(0,84,10,10,true);
        if(Utility){
            Edge.Lamp(-Span,true);Edge.Lamp(Span,true);Edge.Cable(-Span,Span);
        }else{
            for(int S:{-1,1})if(Clear(S*Span,84,34,40,false))Edge.Lamp(S*Span,false);
        }
        const int N=FMath::Clamp(int(Span/670.),1,3);
        const bool Avenue=Block.Park || Block.Theme==3 || Rand.FRand()<.26f;
        const bool Cherry=Rand.FRand()<(Block.Theme==3?.60f:.16f);
        for(int I=0;I<N;++I){
            const double A=(I-(N-1)*.5)*(2*Span/(N+1));
            const int Seed=int(Rand.GetUnsignedInt()),Kind=Rand.RandHelper(10);
            if((Avenue || Kind<2) && Clear(A,88,41,40,true)){
                CityTree(M,Edge.P(A,88,0),Seed,Cherry);
            }else if(Clear(A,88,99,48,false)){
                if(Kind<4)Edge.Cycle(A,Seed);
                else if(Kind<6)Edge.Machine(A,Seed);
                else if(Kind<8)Edge.Poster(A,Seed);
            }
        }
        // A drain at the kerb and a flush inspection cover sit below foot level.
        if(Radius>185. && (uint32(Block.Seed)+Side)%3==0){
            M.Display(TEXT("Street"),Block.Seed,Edge.P(Span*.43,-29,-5.3),In,{81,41,5},1.f,TEXT("NarrowDrainGrate"));
            M.Display(TEXT("Street"),Block.Seed,Edge.P(-Span*.47,-165,-5.2),In,{69,69,5},1.f,TEXT("PlumCrestManhole"));
        }
        if(!Utility && Radius>280. && Clear(Span+238,84,57,52,true)){
            const double A=Span+238;
            if(M.Display(TEXT("Street"),Block.Seed,Edge.P(A,84,0),Along,{54,48,321},1.f,TEXT("PedestrianSignal"))){
                Edge.Box(A,84,355,11,11,94,Ink);
                Edge.Box(A,-12,402,11,201,10,Ink);
                M.Display(TEXT("Street"),Block.Seed,Edge.P(A,-115,324),Along,{49,128,82},1.f,TEXT("SuspendedIntersectionLight"));
            }else Edge.Box(A,84,151,23,23,302,Ink,true);
        }
        if((Radius>310. || (Side%2==0 && Radius>=246.)) && Rand.FRand()<.54f){
            const double A=(Rand.FRand()-.5)*Span*1.32;
            if(Clear(A,-115.,245,99,false))Edge.Car(A,int(Rand.GetUnsignedInt()),Block.Theme);
        }
    }
}

