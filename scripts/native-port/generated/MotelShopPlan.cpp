#include "MotelInterior.h"
#include "MotelDestination.h"

TArray<FMotelInterior::FShop::FSolid> FMotelInterior::FShop::Solids() const
{
    using S=FSolid;
    TArray<S> Pieces;
    const auto Wall=[&](double From,double To,double Other,bool Across,S::EKind Kind){
        const double Mid=(From+To)*.5,Length=To-From;
        if(Length<=0.)return;
        Pieces.Add({Across?FVector2D(Mid,Other):FVector2D(Other,Mid),
            Across?FVector2D(Length,13.):FVector2D(13.,Length),Kind});
    };
    Wall(-W,FrontDoor()-99.,D,true,S::FrontCase);
    Wall(FrontDoor()+99.,W,D,true,S::FrontCase);
    for(int Hand:{-1,1}){
        Wall(-D,-105.,Hand*W,false,S::SideCase);
        Wall(105.,D,Hand*W,false,S::SideCase);
    }
    Pieces.Add({{0.,-D},{2.*W,16.},S::BackWall});
    Pieces.Add({{0.,-D+29.},{2.*W-37.,45.},S::Stock});
    // Shoppers can run straight across the store or switch between the window
    // aisle and stock wall. The offset display leaves the three entrances clear.
    Pieces.Add({{W*.19,D*.59},{W*.70,62.},S::Table});
    return Pieces;
}

void FMotelInterior::PlanMallShop(const FMotelLayout& L,int Index,TArray<FBox2D>& Reserved,TArray<FVector>& Anchors)
{
    const auto& R=L.Rooms[Index];
    if(R.MallZone==6 || (R.MallZone==0 && !R.MallRole) ||
        (R.MallZone==3 && R.MallRole!=0) || (R.MallZone>=4 && R.MallRole%2) ||
        MotelDestination::Rare(R.District))return;
    // Seek a vacant pad against a real tenant wall first. A landlocked parcel
    // may instead take a glazed shopping pavilion with a pedestrian lane behind.
    const auto Rect=[](FVector At,FVector Along,FVector Forward,double X,double Y){
        const FVector2D Half(Along.GetAbs()*X+Forward.GetAbs()*Y),P(At);
        return FBox2D(P-Half,P+Half);
    };
    const auto Try=[&](FVector Center,FVector Front,double W,double D,int Side)
    {
        const FVector Along(Front.Y,-Front.X,0.);
        const auto Body=Rect(Center,Along,Front,W,D);
        const FBox2D Lot(FVector2D(R.Center)-R.Half,FVector2D(R.Center)+R.Half);
        if(!Lot.IsInsideOrOn(Body.Min) || !Lot.IsInsideOrOn(Body.Max))return false;
        const double BackLane=Side==INDEX_NONE?112.:0.;
        const auto Aisles=Rect(Center+Front*((112.-BackLane)*.5),Along,Front,W+116.,D+(112.+BackLane)*.5);
        if(!Lot.IsInsideOrOn(Aisles.Min) || !Lot.IsInsideOrOn(Aisles.Max) ||
            Body.ExpandBy(90.).IsInsideOrOn(FVector2D(R.Center)))return false;
        for(auto& B:Reserved)if(B.Intersect(Aisles))return false;
        for(auto& B:Obstacles)if(B.Intersect(Aisles))return false;
        // Alternate trades along the open street; the seed chooses the first tenancy.
        const int Retail=(R.MallZone*3+R.MallRole+((uint32(L.Rooms[0].DistrictSeed)>>8)&3))%4;
        FShop S{FShop::ETrade(Retail),Center,Along,Front,W,D,Side,(R.MallZone+R.MallRole/4)%3};
        for(const auto& Piece:S.Solids()){
            const auto C=Piece.Center,Half=Piece.Size*.5;
            Obstacles.Add(Rect(S.At(C.X,C.Y),Along,Front,Half.X,Half.Y));
        }
        for(const int Sign:{-1,1}){
            Anchors.Add(S.At(Sign*(W+92.),0.));
            Anchors.Add(S.At(Sign*(W-87.),0.));
            Anchors.Add(S.At(Sign*W*.76,-D*.44));
        }
        Anchors.Add(S.At(0.,0.));
        Anchors.Add(S.At(S.FrontDoor(),D+88.));
        Anchors.Add(S.At(S.FrontDoor(),D-88.));
        Reserved.Add(Aisles);
        Shop=MoveTemp(S);
        return true;
    };
    for(double W:{465.,380.}){
        const double D=W>400.?262.:231.;
        for(int K=0;K<4;++K){
            const int Side=(R.DistrictSeed%4+K)%4;
            if(L.AdjacentShoppingArea(Index,Side)!=INDEX_NONE || R.MallZone==2)continue;
            const auto N=FMotelLayout::Normal(Side),T=FMotelLayout::Tangent(Side);
            const double Half=Side<2?R.Half.Y:R.Half.X;
            for(double S:{-.54,.54,-.38,.38,0.,-.18,.18}){
                const FVector Center=L.WallPoint(Index,Side)+T*(Half*S)-N*(D+13.);
                if(Try(Center,-N,W,D,Side))return;
            }
        }
    }
    const double HalfD=FVector2D(R.MallAlong.GetAbs()).Dot(R.Half);
    const double HalfT=FVector2D(R.MallAcross.GetAbs()).Dot(R.Half);
    for(double Across:{-.43,.43,-.34,.34,-.54,.54})
        for(double Along:{0.,-.17,.17,-.29,.29})
        {
            const auto Site=R.Center+R.MallAcross*(Across*HalfT)+R.MallAlong*(Along*HalfD);
            if(Try(Site,R.MallAcross*(Across>0.?-1.:1.),378.,225.,INDEX_NONE))return;
        }
}
