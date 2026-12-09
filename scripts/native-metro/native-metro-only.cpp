#include "MotelRoom.h"
#include <cstdio>
#include <cstdlib>
// The legacy binary owns older venues/seeds; this command intentionally accepts
// only metro v39. Unreachable entry points fail instead of substituting geometry.
static void WrongVenue(){std::fputs("Unsupported venue in metro-only capture.\n",stderr);std::abort();}
namespace MotelInbetween{void BuildLayout(FMotelLayout&,int,FRandomStream&){WrongVenue();}}
namespace MotelVertigo{void BuildLayout(FMotelLayout&,int,FRandomStream&){WrongVenue();}}
namespace MotelTerminal{void BuildInterchange(FMotelLayout&,int,FRandomStream&){WrongVenue();}void BuildRailNetwork(FMotelLayout&,int,FRandomStream&){WrongVenue();}}
