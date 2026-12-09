// A low wing beside an open court. Keep the recess inside the lease so a
// neighbouring building can never seal the side door, even on narrow streets.
void DrawCourtyardShop(FCityMesh& M,const FMotelCityLot& Lot)
{
    using namespace CityBuilding;
    const FShopFootprint P(Lot);
    FBuilding B(M,P.Hall);
    const double L=P.Left,R=P.Right,J=P.Join,K=P.Back,W=R-L,D=J-K,C=(L+R)*.5,V=(J+K)*.5;
    const bool Kitchen=Food(B.Trade),Wood=B.Style==Machiya || B.District>=4;
    const FColor Frame=Wood?Timber:Ink,Plaster=Wood?Paper:B.Wall,Deck=Kitchen?FColor(177,143,103):Steel;
    if(M.Skyline){
        DrawDistantBuilding(M,P.Hall);
        B.Box(C,V,143,W,D,286,Plaster);
        B.Box(C,V,292,W+14,D+8,12,Frame);
        return;
    }
    DrawCityBuilding(M,P.Hall);
    B.Box(C,V,2,W,D,4,Deck);
    B.Box(C,V,284,W,D,20,Plaster);
    B.Box(C,V,299,W+18,D+6,12,Frame);
    // Partition the outside edges at actual openings. The fourth edge
    // shares the sales hall wall, except where the workshop wraps past it.
    auto Edge=[&](bool Vertical,double Fixed,int Normal,double Low,double High,bool Open,double Door){
        const FVector Out=(Vertical?P.X:P.Y)*Normal;
        auto Piece=[&](double A,double Z,double Span,double Thick,double Height,FColor Color,bool Solid=false,double Offset=0.){
            if(Span<=0.)return;
            const double F=Fixed+Normal*Offset;
            B.Box(Vertical?F:A,Vertical?A:F,Z,Vertical?Thick:Span,Vertical?Span:Thick,Height,Color,Solid);
        };
        auto Wall=[&](double A,double End){
            Piece((A+End)*.5,139.,End-A,18,278,Plaster,true,-9);
            Piece((A+End)*.5,37.,End-A,22,72,Frame,false,-9);
            if(!M.Detail)return;
            for(double U=A+21.;U<End-10.;U+=86.)Piece(U,147,7,25,274,Frame,false,-9);
        };
        if(!Open){Wall(Low,High);return;}
        Wall(Low,Door-103.);Wall(Door+103.,High);
        Piece(Door,253,206,18,46,Frame,false,-9);
        for(int S:{-1,1})Piece(Door+S*103.,116,10,28,232,Frame,false,-9);
        Piece(Door,253,235,83,8,Wood?Slate:B.Accent,false,31);
        Piece(Door,283,220,12,42,Frame,false,11);
        Piece(Door,2,204,102,4,Smoke,false,48);
        if(!M.Detail)return;
        const FVector Mark=P.At(Vertical?Fixed:Door,Vertical?Door:Fixed,283.);
        M.Sign(Mark+Out*19.,Out,201,24,Lot.Name.ToUpper(),Glow);
        M.Sign(Mark-Out*20.-FVector(0,0,33),-Out,90,19,TEXT("EXIT"),Paper);
        for(int I=-3;I<=3;++I){
            Piece(Door+I*29.,237,28,3,23,I==0?Ivory:B.Accent,false,59);
            Piece(Door+I*29.,229,28,4,3,Gold,false,59);
        }
    };
    for(int S:{-1,1})Edge(true,S<0?L:R,S,K+18.,J,!P.Through && (P.Both || S==P.Hand),P.DoorY);
    Edge(false,K,-1,L,R,P.Through,P.ReturnX);
    if(P.Through)Edge(false,J,1,P.Hand<0?L:B.W,P.Hand<0?-B.W:R,true,P.SideX);
    // On a street-facing short wing, lead customers around the corner.
    // The picture case is shallow enough to stay inside the setback.
    if(Lot.Shape==4){
        const double Art=FMath::Min(189.,W*.36),A=C-P.Hand*W*.21;
        B.Box(C,K-9,263,W-10,18,63,Frame);
        B.Box(C,K-39,224,W,78,8,B.Accent);
        B.Box(C,K-75,215,W,6,18,B.Accent);
        B.Box(A,K-12,128,Art+12,17,151,Frame);
        B.Box(C+P.Hand*W*.23,K-10,141,W*.34,16,78,Frame);
        if(M.Detail){
            M.Sign(P.At(C,K-21,266),-P.Y,W-52,33,Lot.Name.ToUpper(),Paper);
            M.Print(P.At(A,K-22,128),-P.Y,Art,139,B.Ad());
            M.Sign(P.At(C+P.Hand*W*.23,K-21,144),-P.Y,W*.31,23,
                P.Hand>0?TEXT("ENTRY  >"):TEXT("<  ENTRY"),Glow);
            for(int I=0;I<11;I+=2)B.Box(C+(I-5)*W/11.,K-39,225,W/11.,79,9,Paper);
            B.Tube(C,K-47,219,W*.8,5,2,Glow);
        }
    }
    // Work benches face the connecting passage. Keep a clear turning circle
    // at the inner doorway and an unobstructed crossing to every court.
    auto Bench=[&](double A,double Y,double Span,int Number){
        if(Span<100.)return;
        if(!Kitchen){B.Fixture(A,Y,Span,75,0,90+Number,0);return;}
        B.Box(A,Y,49,Span,69,91,Frame,true);
        if(!M.Detail)return;
        B.Box(A,Y,97,Span+3,75,6,Steel);
        B.Box(A,Y-27,183,Span,20,8,Oak);
        for(int I=0;I<4;++I){
            const double U=A+(I-1.5)*Span*.23;
            B.Box(U,Y+35,51,Span*.22,2,74,Cedar);
            B.Box(U,Y+37,78,14,3,2,Steel);
            B.Drum(U,Y-27,187,8,8,18+4*(I%2),Stock[(I+Number)%7]);
            B.Drum(U,Y-27,205+4*(I%2),8,8,3,Gold);
            if(I<2)for(int H=0;H<=I+1;++H)B.Drum(U,Y,101+H*6,10,15,8,Ivory);
            else {B.Drum(U,Y,101,14,15,21,Smoke);B.Drum(U,Y,122,17,15,3,Steel);B.Drum(U,Y,125,4,4,4,Frame);}
        }
    };
    auto Row=[&](double A,double End){
        const int N=FMath::Max(1,FMath::CeilToInt((End-A)/213.));
        const double Span=(End-A)/N;
        for(int I=0;I<N;++I)Bench(A+(I+.5)*Span,K+64,Span-5,I);
    };
    if(P.Through){Row(L+26,P.ReturnX-143);Row(P.ReturnX+143,R-26);}
    else Row(L+26,R-26);
    // Give the deep workshop a separate packing bay along the blind side.
    if(P.Through || (!P.Both && W>625.)){
        const double A=P.Hand>0?L+88:R-88;
        B.Box(A,V+36,47,111,175,86,Cedar,true);
        if(M.Detail){
            B.Box(A,V+36,94,118,181,9,Oak);
            for(int I=0;I<3;++I){
                B.Box(A,V-20+I*54,113,61,42,30,{188,145,93});
                B.Box(A,V-20+I*54,128,10,43,1,Paper);
            }
        }
    }
    if(!M.Detail)return;
    for(double U=L+18;U<R;U+=84.)B.Box(U,V,268,9,D,13,Frame);
    for(double U=L+70;U<R-55;U+=153.)B.Box(U,V,4.2,1,D,0.3,Smoke);
    for(double T=K+78;T<J;T+=78.)B.Box(C,T,4.3,W,1,0.3,Smoke);
    B.Box(C,V,257,W*.63,15,7,Frame);
    B.Tube(C,V,253,W*.61,12,2,Glow);
    M.Sign(P.At(0,J-3,252),-P.Y,198,19,Kitchen?TEXT("DINING"):TEXT("SALES FLOOR"),Paper);
    // Paving and an overhead timber screen lead around the bend. No props
    // intrude on the public path from the lot edge to the recessed door.
    for(int S:{-1,1})if(P.Both || S==P.Hand){
        const double Inner=P.Through?S*B.W:S<0?L:R;
        const double Outer=P.Through?(S<0?L:R):S*B.W;
        const double Span=FMath::Abs(Outer-Inner),Mid=(Inner+Outer)*.5;
        const double Start=P.Through?J:K,End=P.Through?B.Front:J;
        for(double T=Start+30;T<End;T+=62.)B.Box(Mid,T,1,Span-9,59,2,Ivory);
        if(!P.Through){
            const double Art=FMath::Min(180.,Span*.64);
            B.Box(Mid,J-4.,135,Span-6,8,269,Frame);
            for(double U=-Span*.5+12;U<Span*.5-7.;U+=17.)
                B.Box(Mid+U,J-10.,135,7,5,266,Wood?Oak:Cedar);
            B.Box(Mid,J-16.,141,Art+10,9,158,Ink);
            M.Print(P.At(Mid,J-22.,141),-P.Y,Art,147,B.Ad());
            B.Box(Mid,J-14.,239,Art+16,10,33,Ink);
            M.Sign(P.At(Mid,J-20.,239),-P.Y,Art,18,Lot.Name.ToUpper(),Glow);
            B.Tube(Mid,J-18.,262,Art+19,9,3,Glow);
        }
        const double Gate=P.Through?J+110.:P.DoorY;
        for(int I=-3;I<=3;++I)B.Box(Mid,Gate+I*22,322,Span,10,12,Wood?Cedar:B.Trim);
        B.Box(Outer-S*9,Gate,314,14,162,12,Frame);
        B.Box(Inner+S*9,Gate,314,14,162,12,Frame);
        if(!P.Through)for(int I:{-1,1})B.Box(Inner,Gate+I*72,300,28,15,23,Frame);
        for(int I:{-1,1})for(double U:{Outer-S*9,Inner+S*9}){
            if(!P.Through && U==Inner+S*9)continue;
            B.Box(U,Gate+I*72,157,12,12,314,Frame);
        }
        B.Drum(Outer-S*38,Gate+39,1,18,27,44,Slate);
        B.Drum(Outer-S*38,Gate+39,45,26,19,33,{78,128,84});
        B.Drum(Outer-S*38,Gate+39,76,18,6,22,{119,159,85});
    }
}

