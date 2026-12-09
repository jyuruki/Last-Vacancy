// Check the tightest example of each new layout using the packaged collision.
// Keep the search inside the shop so it cannot pass by going around the block.
bool CrossShop(UWorld& World,const AActor* Player,const FMotelCityLot& L){
    const FVector Side=FVector::UpVector.Cross(L.Front);
    const double Step=38.,Start=L.Depth*.5-72.,End=-L.Depth*.5+26.;
    const FVector A=L.Center+L.Front*Start+FVector(0,0,95.);
    auto Point=[&](FIntPoint P){return A+Side*(P.X*Step)-L.Front*(P.Y*Step);};
    const FCollisionQueryParams Query(SCENE_QUERY_STAT(MotelShopWalk),false,Player);
    const auto Body=FCollisionShape::MakeCapsule(34.f,87.f);
    TSet<FIntPoint> Seen;
    TArray<FIntPoint> Q;Q.Add(FIntPoint::ZeroValue);Seen.Add(Q[0]);
    for(int H=0;H<Q.Num();++H){
        const FIntPoint P=Q[H];
        if(P.X==0 && Start-P.Y*Step<=End)return true;
        for(FIntPoint D:{FIntPoint(0,1),FIntPoint(1,0),FIntPoint(-1,0),FIntPoint(0,-1)}){
            const FIntPoint N=P+D;
            if(N.Y<0 || Start-N.Y*Step<End-Step || FMath::Abs(N.X)*Step>L.Width*.5-67. || Seen.Contains(N))continue;
            if(World.SweepTestByChannel(Point(P),Point(N),FQuat::Identity,ECC_Pawn,Body,Query))continue;
            Seen.Add(N);Q.Add(N);
        }
    }
    UE_LOG(LogTemp,Error,TEXT("SHOP_BLOCKED %s plan=%d frontage=%d width=%.0f depth=%.0f"),*L.Name,L.FloorPlan,L.ShopFront,L.Width,L.Depth);
    return false;
}
bool CheckShopPlans(UWorld& World,const AActor* Player,const FMotelCity& City){
    const FMotelCityLot* Pick[16]={};
    TSet<int> Designs;
    int Count=0,Passed=0;
    for(const auto& B:City.Blocks)for(const auto& L:B.Lots)if(L.Shop && !L.Floors && !L.Shape && !L.Loft){
        ++Count;Designs.Add(((L.Kind*8+L.FloorPlan)*8+L.ShopFront)*8+L.Finish);
        auto& Best=Pick[L.FloorPlan+(CityDiningTrade(L.Kind)?8:0)];
        if(!Best || L.Width*L.Depth<Best->Width*Best->Depth)Best=&L;
    }
    for(const auto* L:Pick)if(L && CrossShop(World,Player,*L))++Passed;
    UE_LOG(LogTemp,Display,TEXT("SHOP_WALK %d/16 sample layouts crossed, %d shops, %d trade/plan/front/finish combinations"),Passed,Count,Designs.Num());
    return Passed==16;
}
void ShopPhotos(const FMotelCity& City,TArray<FStreetPhoto>& Shots){
    const FVector Up=FVector::UpVector;
    struct FSubject {const TCHAR* Name;int Count;};
    const FSubject Subjects[]={{TEXT("Ramen"),3},{TEXT("Books"),3},{TEXT("Arcade"),2},{TEXT("Guitars"),1},
        {TEXT("Flowers"),1},{TEXT("Bakery"),2},{TEXT("Clothing"),1},{TEXT("Pottery"),1}};
    TSet<int> Fronts;
    for(const auto& Subject:Subjects){
        TSet<int> Plans,Finishes;
        for(int J=0;J<Subject.Count;++J){
            const FMotelCityLot* Pick=nullptr;double Best=-DBL_MAX;int Station=-1;
            for(const auto& B:City.Blocks)for(const auto& L:B.Lots){
                if(!L.Shop || L.Floors || L.Shape || L.Loft || FCString::Strcmp(CityTradeName(L.Kind),Subject.Name) || Plans.Contains(L.FloorPlan))continue;
                const double Score=(Finishes.Contains(L.Finish)?0:8)+(Fronts.Contains(L.ShopFront)?0:2)-FMath::Abs(L.Width-1060.)*.004;
                if(Score>Best){Pick=&L;Best=Score;Station=B.Station;}
            }
            if(!Pick)break;
            const auto& L=*Pick;Plans.Add(L.FloorPlan);Finishes.Add(L.Finish);
            const auto Base=FString::Printf(TEXT("%s%d"),Subject.Name,J+1);
            const FVector Door=L.Center+L.Front*(L.Depth*.5-106.);
            const FVector Side=Up.Cross(L.Front);
            const double Offset=L.FloorPlan==0?((uint32(L.Seed)&128)?-66.:66.):L.FloorPlan==1?68.:0.;
            Shots.Add({Base+TEXT(".png"),Door-L.Front*46.+Side*Offset+Up*159.,L.Center+Up*119.});
            if(!Fronts.Contains(L.ShopFront)){
                Fronts.Add(L.ShopFront);
                Shots.Add({Base+TEXT("Outside.png"),Door+L.Front*349.+Up*164.,Door+Up*181.});
            }
            UE_LOG(LogTemp,Display,TEXT("SHOP_PHOTO %s %s station=%d plan=%d front=%d finish=%d"),*Base,*L.Name,Station,L.FloorPlan,L.ShopFront,L.Finish);
        }
    }
}

