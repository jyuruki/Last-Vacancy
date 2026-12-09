#pragma once
#include "CoreMinimal.h"
#include "NativeRender.h"
class AMotelRoom;

namespace MotelLibrary
{
    struct FModel
    {
        FString Category,Name,Label,Path;
        FVector Size;
        bool Rigged=false;
        int Volume=0;
        UStaticMesh* Load() const;
    };
    const TArray<FModel>& Models();
    const TArray<FString>& Categories();
    const TArray<int>& Members(const FString& Category);
    UStaticMesh* Fit(const TCHAR* Category,int32 Seed,FVector Base,float Yaw,FVector MaxSize,
                    float MaxScale,const TCHAR* Filter,FTransform& Out);
    bool Place(AMotelRoom& Room,const TCHAR* Category,int32 Seed,FVector Base,float Yaw,FVector MaxSize,
               float MaxScale=1.f,const TCHAR* Filter=nullptr,FVector* OutSize=nullptr);
}
