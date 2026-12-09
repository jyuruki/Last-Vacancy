#pragma once
#include "CoreMinimal.h"


// Packed for replication. A massive station network can have more links than rooms.
USTRUCT()
struct FMotelPassageMask
{
    GENERATED_BODY()
    UPROPERTY() uint32 Words[8]{};
    FMotelPassageMask()=default;
    FMotelPassageMask(int32 Initial){Words[0]=uint32(Initial);if(Initial==-1)for(auto& Word:Words)Word=MAX_uint32;}
    bool Has(int Index) const {return uint32(Index)<256 && (Words[Index/32]&(1u<<(Index%32)))!=0;}
    void Add(int Index){check(uint32(Index)<256);Words[Index/32]|=1u<<(Index%32);}
    FMotelPassageMask Without(int Index) const {auto Copy=*this;if(uint32(Index)<256)Copy.Words[Index/32]&=~(1u<<(Index%32));return Copy;}
    bool operator==(const FMotelPassageMask& Other) const {return FMemory::Memcmp(Words,Other.Words,sizeof(Words))==0;}
    bool operator!=(const FMotelPassageMask& Other) const {return !(*this==Other);}
};