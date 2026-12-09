#pragma once
#include "MotelCity.h"
// Writes the authoritative v39 street/navigation metadata in native centimetres.
// Call while writing the value of the top-level "city" capture property.
void WriteNativeCity(const FMotelCity& City);
