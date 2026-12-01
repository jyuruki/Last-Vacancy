#include "MotelRoom.h"
#include "MotelNature.h"
#include "MotelNatureMesh.h"
#include "MotelCreekChannel.h"

namespace
{
    using namespace Timberline;
    const FWildPeak* NearbyPeak(const FWildReserve& W,FVector P)
    {
        const FWildPeak* Closest=nullptr;double Distance=DBL_MAX;
        for(const auto& K:W.Peaks){const auto Length=FVector::DistSquared2D(K.Crown,P);
            if(Length<Distance){Distance=Length;Closest=&K;}}
        return Closest;
    }
    double BedStrike(const FWildReserve& W,FVector P)
    {
        const FVector2D D=W.RainDirection;
        const double X=FVector2D(P).Dot(D),Y=FVector2D(P).Dot(FVector2D(-D.Y,D.X));
        return Y/1190.+P.Z/1740.+.61*FMath::Sin(X/1800.+W.Phase)+.52*Noise(X/900.,Y/1920.);
    }
    FLinearColor Cover(const FWildReserve& W,FVector P,FVector N,double Trail)
    {
        const double Moss=.5+.6*Noise(P.X/690.+W.Phase,P.Y/480.);
        const auto Understory=FMath::Lerp(Tint(77,98,61),Tint(150,157,96),float(Moss));
        const auto Path=FMath::Lerp(Tint(143,137,113),Understory,float(FMath::SmoothStep(61.,165.,Trail+37.*Noise(P.X/87.,P.Y/87.))));
        const double Frost=FMath::SmoothStep(W.ForestCeiling+170.,W.ForestCeiling+1930.,P.Z+540.*Noise(P.X/821.,P.Y/630.)+N.X*680.);
        const auto Tundra=FMath::Lerp(Path,Tint(130,139,117),float(FMath::SmoothStep(W.ForestCeiling-760.,W.ForestCeiling+340.,P.Z)));
        const double Strata=FMath::Sin(P.Z/133.+P.X/770.+1.9*Noise(P.X/330.,P.Y/670.));
        const auto Slate=FMath::Lerp(Tint(62,74,90),Tint(139,142,144),float(.41+.32*Strata+.14*Moss));
        const auto Firn=FMath::Lerp(Tint(157,182,208),Tint(231,237,240),float(.49+.28*Moss+.15*Strata));
        const double Rib=FMath::Abs(FMath::Sin(BedStrike(W,P)));
        const double Dip=FVector2D(N).Dot(W.RainDirection);
        const double Rock=1.-FMath::SmoothStep(.10,.55,Rib+.24*Dip+.09*Noise(P.X/327.,P.Y/290.));
        const double Drift=(1.-Rock*.90)*FMath::SmoothStep(.45,1.0,N.Z+.28*Dip+.18*Noise(P.X/570.,P.Y/710.));
        return FMath::Lerp(Tundra,FMath::Lerp(Slate,Firn,float(Drift)),float(Frost));
    }

    // A bed of metamorphic rock emerges gradually from the glacier. Both
    // flanks of the outcrop are planted on the actual colliding terrain.
    FBox2D SchistBed(FMesh& Stone,FRandomStream& S,FVector Mid,FVector Along,double Span,
        double Width,double Height,TFunctionRef<FVector(FVector)> Floor)
    {
        const FVector Cross(-Along.Y,Along.X,0),Up=FVector::UpVector;
        const double Phase=S.FRandRange(-PI,PI),Lean=S.FRandRange(-.56,.56);
        FBox2D Bounds(ForceInit);
        FVector Last[7];
        for(int I=0;I<=20;++I){
            const double U=I/20.,Cap=FMath::Pow(FMath::Max(0.,FMath::Sin(PI*U)),.68);
            const double Rise=Height*Cap*(.68+.32*FMath::Abs(FMath::Sin(9.2*U+Phase))+.09*FMath::Sin(25.*U+Phase));
            const double W=Width*(.13+.87*Cap);
            const auto P=Mid+Along*((U-.5)*Span)+Cross*(Width*(.26*FMath::Sin(U*4.+Phase)+Lean*U));
            const auto A=Floor(P-Cross*W*.79),B=Floor(P-Cross*W*.62),C=Floor(P-Cross*W*.51);
            const auto D=Floor(P+Cross*W*.02),E=Floor(P+Cross*W*.51),F=Floor(P+Cross*W*.70);
            const FVector Row[]={A-Up*7.,B+Up*(Rise*.38),C+Up*(Rise*.67),D+Up*Rise,
                E+Up*(Rise*(.76+.07*FMath::Sin(U*8.))),F+Up*(Rise*.21),F+Cross*W*.13-Up*5.};
            if(I){
                for(int J=0;J<6;++J){
                    const auto Col=J==0?Tint(65,77,91):J==1?Tint(118,127,140):J==2?Tint(78,91,106):
                        J==3?Tint(214,227,234):J==4?Tint(135,159,176):Tint(80,93,106);
                    Stone.Tri(Last[J],Row[J],Row[J+1],Col);Stone.Tri(Last[J],Row[J+1],Last[J+1],Col*.99f);
                }
            }
            for(int K=0;K<7;++K){Last[K]=Row[K];Bounds+=FVector2D(Row[K]);}
        }
        return Bounds;
    }
}

void AMotelRoom::BuildWildCountry()
{
    using namespace Timberline;
    using F=EFinish;
    const auto& W=Wildland(LayoutSeed);
    const double Step=FMotelLayout::SizedVenue(LayoutSeed)>=0 && W.Sites.Num()>32?135.:94.;
    const double Spacing=W.Spacing;
    const FVector Up=FVector::UpVector;
    WildCanopy.Reset();
    FBox2D Bounds(ForceInit);
    for(const auto& R:Layout.Rooms){Bounds+=FVector2D(R.Center)-R.Half;Bounds+=FVector2D(R.Center)+R.Half;}
    const int X0=FMath::FloorToInt((Bounds.Min.X-1250.)/Step),X1=FMath::CeilToInt((Bounds.Max.X+1250.)/Step);
    const int Y0=FMath::FloorToInt((Bounds.Min.Y-1250.)/Step),Y1=FMath::CeilToInt((Bounds.Max.Y+1250.)/Step);
    const int Cols=X1-X0+1,Rows=Y1-Y0+1;
    FRandomStream Draw(uint32(LayoutSeed)^0xac15ec7bu);
    const auto Dry=[&](FVector P){return WildGround(LayoutSeed,P).Z;};
    TArray<FCreekChannel> Creeks;
    for(const auto& R:Layout.Rooms)if(Form(R)==CreekBend)Creeks.Emplace(R,Dry);
    // Cut a small, level bench into the hillside wherever trail crews installed a cache.
    TMap<FIntPoint,FVector> Landings;
    for(const auto& Room:Layout.Rooms)Landings.Add(Room.Slot,Kiosk(Room));
    const auto Elevation=[&](FVector P){
        double Z=Dry(P);for(const auto& Channel:Creeks)Z=Channel.Bed(P,Z);
        const auto* Landing=Landings.Find(FIntPoint(FMath::RoundToInt(P.X/Spacing),FMath::RoundToInt(P.Y/Spacing)));
        if(Landing){
            const double Distance=FVector::DistSquared2D(P,*Landing);
            if(Distance<510.*510.)Z=FMath::Lerp(Landing->Z,Z,FMath::SmoothStep(225.,510.,FMath::Sqrt(Distance)));
        }
        return Z;
    };
    const auto Normal=[&](FVector P){
        return FVector(Elevation(P-FVector(18.,0,0))-Elevation(P+FVector(18.,0,0)),Elevation(P-FVector(0,18.,0))-Elevation(P+FVector(0,18.,0)),36.).GetSafeNormal();
    };
    auto* Plain=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Motel/Nature/M_TimberlineSurface.M_TimberlineSurface"));
    auto* ForestFloor=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Motel/Nature/M_TimberlineGround.M_TimberlineGround"));
    auto* Granite=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Motel/Nature/M_AlpineGranite.M_AlpineGranite"));
    auto* Snow=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Motel/Nature/M_GlasshornSnow.M_GlasshornSnow"));
    auto* Water=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Motel/Nature/M_TrailCreek.M_TrailCreek"));
    const auto Submit=[&](const FMesh& Mesh,UMaterialInterface* Mat,bool Solid,const TCHAR* MeshTag){
        if(Mesh.T.IsEmpty())return;
        auto* Part=NewObject<UProceduralMeshComponent>(this);Part->SetupAttachment(RootComponent);
        Part->SetMobility(EComponentMobility::Static);Part->SetCanEverAffectNavigation(false);Part->SetGenerateOverlapEvents(false);
        Part->SetCollisionEnabled(Solid?ECollisionEnabled::QueryAndPhysics:ECollisionEnabled::NoCollision);
        Part->SetCollisionObjectType(ECC_WorldStatic);Part->SetCollisionResponseToAllChannels(ECR_Block);
        if(Mat==Water)Part->SetCastShadow(false);
        if(FCString::Strcmp(MeshTag,TEXT("TimberlineWildGround"))==0 || FCString::Strcmp(MeshTag,TEXT("TimberlineWildSnow"))==0){
            Part->SetWalkableSlopeOverride(FWalkableSlopeOverride(WalkableSlope_Increase,55.f));TrailTerrain.Add(Part);
        }
        Part->bUseComplexAsSimpleCollision=true;Part->ComponentTags.Add(FName(MeshTag));
        Part->CreateMeshSection_LinearColor(0,Mesh.V,Mesh.T,Mesh.N,Mesh.UV,Mesh.C,{},Solid);
        Part->SetMaterial(0,Mat);AddInstanceComponent(Part);Part->RegisterComponent();
    };
    FMesh Terrain;TArray<int32> HighFaces;
    TMap<FIntPoint,int> Parcels;for(int I=0;I<Layout.Rooms.Num();++I)Parcels.Add(Layout.Rooms[I].Slot,I);
    for(int Y=Y0;Y<=Y1;++Y)for(int X=X0;X<=X1;++X){
        FVector P(X*Step,Y*Step,0.);P.Z=Elevation(P);Terrain.V.Add(P);const auto N=Normal(P);Terrain.N.Add(N);
        const int* Room=Parcels.Find(FIntPoint(FMath::RoundToInt(P.X/Spacing),FMath::RoundToInt(P.Y/Spacing)));
        auto Color=Cover(W,P,N,Room?TrailDistance(Layout.Rooms[*Room],P):DBL_MAX);
        for(const auto& Channel:Creeks)Color=FMath::Lerp(Color,Tint(105,97,80),float(Channel.BankTint(P)*.86));
        Terrain.C.Add(Color);Terrain.UV.Add(FVector2D(P)/190.);
        if(X<X1 && Y<Y1){
            const int I=(Y-Y0)*Cols+X-X0;
            auto& Faces=P.Z>W.ForestCeiling+170.?HighFaces:Terrain.T;
            Faces.Append({I,I+Cols,I+1,I+1,I+Cols,I+Cols+1});
        }
    }
    Submit(Terrain,ForestFloor,true,TEXT("TimberlineWildGround"));
    if(!HighFaces.IsEmpty()){Swap(Terrain.T,HighFaces);Submit(Terrain,Snow,true,TEXT("TimberlineWildSnow"));}
    const auto Floor=[&](FVector P){
        const double CX=P.X/Step-X0,CY=P.Y/Step-Y0;const int X=FMath::FloorToInt(CX),Y=FMath::FloorToInt(CY);
        if(X<0 || X>=Cols-1 || Y<0 || Y>=Rows-1){P.Z=Elevation(P);return P;}
        const int I=Y*Cols+X;const double A=Terrain.V[I].Z,B=Terrain.V[I+1].Z,C=Terrain.V[I+Cols].Z,D=Terrain.V[I+Cols+1].Z;
        const double U=CX-X,V=CY-Y;
        P.Z=U+V<1.?A*(1.-U-V)+B*U+C*V:D*(U+V-1.)+B*(1.-V)+C*(1.-U);return P;
    };
    if(!Creeks.IsEmpty()){
        FMesh Stream,Pebbles;
        for(const auto& Channel:Creeks)Channel.BuildWater(Stream,Pebbles,Draw,[&](FVector P){return Floor(P).Z;});
        Submit(Stream,Water,false,TEXT("TimberlineWildCreek"));Submit(Pebbles,Granite,false,TEXT("TimberlineWildRiverbed"));
    }
    // Match every perimeter vertex and extend down into a continuous valley.
    // Forest seeds have a rolling forest horizon. A solitary horn stands above
    // a low backdrop, while high-country seeds look over deep glacial valleys.
    FMesh Vista;
    TArray<FVector> Rim;
    for(int X=0;X<Cols-1;++X)Rim.Add(Terrain.V[X]);
    for(int Y=0;Y<Rows-1;++Y)Rim.Add(Terrain.V[Y*Cols+Cols-1]);
    for(int X=Cols-1;X>0;--X)Rim.Add(Terrain.V[(Rows-1)*Cols+X]);
    for(int Y=Rows-1;Y>0;--Y)Rim.Add(Terrain.V[Y*Cols]);
    const FVector2D Center=Bounds.GetCenter();
    constexpr int Rings=48;
    const auto DistantHeight=[&](FVector P,double Out){
        const double Warp=Noise(P.X/10800.+W.Phase,P.Y/13700.);
        const double X=P.X/8760.+Warp*.48,Y=P.Y/6150.-Warp*.77;
        const double Fold=Noise(X+W.Phase,Y);
        const double Hills=710.*Fold+170.*Noise(X*2.45,Y*2.85);
        const double Bed=W.AlpineOnly?W.Base*.49+3.1*Hills+575.*FMath::Abs(Noise(Y*1.35,X*2.)) :
            W.Base+Hills*(W.Peaks.Num()>1?2.1:.72);
        return FMath::Lerp(Floor(P).Z,Bed,FMath::SmoothStep(100.,15600.,Out));
    };
    for(int Ring=0;Ring<=Rings;++Ring){
        const double Out=FMath::Pow(double(Ring)/Rings,1.38)*51000.;
        for(int I=0;I<Rim.Num();++I){
            const FVector2D D=(FVector2D(Rim[I])-Center).GetSafeNormal();
            FVector P(FVector2D(Rim[I])+D*Out,0.);
            P.Z=DistantHeight(P,Out);
            const int A=Ring*Rim.Num()+I,B=Ring*Rim.Num()+(I+1)%Rim.Num();
            const auto N=FVector(DistantHeight(P-FVector(95.,0,0),Out-95.*D.X)-DistantHeight(P+FVector(95.,0,0),Out+95.*D.X),
                DistantHeight(P-FVector(0,95.,0),Out-95.*D.Y)-DistantHeight(P+FVector(0,95.,0),Out+95.*D.Y),190.).GetSafeNormal();
            Vista.V.Add(P);Vista.N.Add(N);Vista.UV.Add(FVector2D(P)/290.);
            const double Haze=FMath::SmoothStep(2100.,44700.,Out);
            auto TintAtDistance=Cover(W,P,N,DBL_MAX);
            if(W.AlpineOnly){
                const double Stone=.48+.28*Noise(P.X/5200.,P.Y/5900.)+.24*N.X;
                const auto ValleyRock=FMath::Lerp(Tint(109,126,144),Tint(167,182,195),float(Stone));
                TintAtDistance=FMath::Lerp(TintAtDistance,ValleyRock,float(FMath::SmoothStep(200.,6400.,Out)));
            }
            Vista.C.Add(FMath::Lerp(TintAtDistance,W.AlpineOnly?Tint(156,180,202):Tint(119,153,158),float(.71*Haze)));
            if(Ring<Rings)Vista.T.Append({A,B,A+Rim.Num(),B,B+Rim.Num(),A+Rim.Num()});
        }
    }
    Submit(Vista,Plain,false,TEXT("TimberlineWildHorizon"));
    TArray<TArray<FBox2D>> SolidFootprints;SolidFootprints.SetNum(Layout.Rooms.Num());
    for(int Room=0;Room<Layout.Rooms.Num();++Room){
        const auto& R=Layout.Rooms[Room];FRandomStream S(uint32(R.DistrictSeed)^0x2bc5b9du);
        FMesh Forest,Stones,Details,Trunks,Schist,SnowLips;
        auto& Solids=SolidFootprints[Room];
        const auto D=Forward(R),T=FVector(-D.Y,D.X,0.);const auto Pad=Floor(Kiosk(R));
        const auto NearUse=[&](FVector P,double Radius){
            if(FVector::Dist2D(R.Center,P)<355.+Radius || FVector::Dist2D(Pad,P)<280.+Radius)return true;
            if(W.Peaks.ContainsByPredicate([&](const auto& K){return FVector::Dist2D(K.Crown,P)<330.+Radius;}))return true;
            for(const auto& H:Layout.Entrances)if(H.Room==Room && (FVector::Dist2D(H.Exit,P)<310.+Radius || FVector::Dist2D(H.Hidden,P)<180.+Radius))return true;
            for(const auto& G:Layout.Passages)if((G.A==Room || G.B==Room) && FVector::Dist2D(G.Mid(),P)<510.+Radius)return true;
            return false;
        };
        const auto Tree=[&](FVector P,double H,bool Aspen,bool Close){
            P=Floor(P);if(Aspen)Forest.Aspen(S,P,H);else Forest.Pine(S,P,H,!Close);
            WildCanopy.Add(FVector4(P,H));
            Trunks.Rod(P-Up*8.,P+Up*H*.70,H*.029,H*.014,Tint(101,82,60),7);
        };
        const auto* Nearest=NearbyPeak(W,R.Center);
        // Layered ridges follow the strike of the exposed rock. Shorter shards
        // break away downhill; their darker face reads across the snow saddle.
        if(Nearest && R.Center.Z>W.ForestCeiling-380.){
            FRandomStream Fold(uint32(R.DistrictSeed)^0x990e6b1u);
            const FVector Axis(W.RainDirection,0.),Cross(-Axis.Y,Axis.X,0.);
            int Beds=0;
            for(int Try=0;Try<140 && Beds<7;++Try){
                auto P=Floor(R.Center+FVector(Fold.FRandRange(-.405,.405)*Spacing,Fold.FRandRange(-.405,.405)*Spacing,0.));
                const double Vein=FMath::Abs(FMath::Sin(BedStrike(W,P)));
                if(Vein>.65 || P.Z<W.ForestCeiling-180.)continue;
                const double Span=Fold.FRandRange(420.,1050.),Width=Fold.FRandRange(87.,205.);
                const auto Direction=(Axis+Cross*Fold.FRandRange(-.21,.21)).GetSafeNormal2D();
                bool Clear=true;
                for(int J=-2;J<=2;++J){
                    const auto Along=P+Direction*(J*.25*Span);
                    if(NearUse(Along,Width*.6) || TrailDistance(R,Along)<105.+Width*.75 ||
                       Solids.ContainsByPredicate([&](const auto& B){return B.ExpandBy(Width+65.).IsInsideOrOn(FVector2D(Along));})){Clear=false;break;}
                }
                if(!Clear)continue;
                const double Height=Width*Fold.FRandRange(.83,1.94);
                Solids.Add(SchistBed(Schist,Fold,P,Direction,Span,Width,Height,Floor));
                ++Beds;
            }
            // Wind scours shallow grooves separated by a curved lip. Keep the
            // loose wind skin flat against the triangulated snowfield.
            for(int Patch=0;Patch<25;++Patch){
                const auto P=Floor(R.Center+FVector(Fold.FRandRange(-.45,.45)*Spacing,Fold.FRandRange(-.45,.45)*Spacing,0.));
                if(P.Z<W.ForestCeiling+770. || NearUse(P,90.))continue;
                const double Scale=Fold.FRandRange(.61,1.63);
                for(int J=0;J<5;++J){
                    const auto Mid=P+Cross*((J-2)*44.*Scale)+Axis*Fold.FRandRange(-102.,102.);
                    const double Length=Fold.FRandRange(142.,278.)*Scale;
                    FVector Previous[3];
                    for(int K=0;K<=8;++K){
                        const double U=K/8.,Curve=FMath::Sin(PI*U);
                        const auto Crest=Mid+Axis*((U-.5)*Length)+Cross*(8.*Curve*Scale);
                        const FVector Row[]={Floor(Crest-Cross*Curve*11.*Scale)+Up,Floor(Crest)+Up*(1.+4.6*Curve*Scale),Floor(Crest+Cross*Curve*5.*Scale)+Up};
                        if(K)for(int Q=0;Q<2;++Q){
                            const auto Col=Q==0?Tint(212,225,234):Tint(172,193,210);
                            SnowLips.Tri(Previous[Q],Row[Q],Previous[Q+1],Col);
                            SnowLips.Tri(Previous[Q+1],Row[Q],Row[Q+1],Col);
                        }
                        for(int Q=0;Q<3;++Q)Previous[Q]=Row[Q];
                    }
                }
            }
        }
        // Stands form distinct islands beside the trail. Record their footprint
        // for the same local obstacle graph the zombies use around a rock bed.
        for(int Attempt=0,Islands=0;Attempt<150 && Islands<(R.Center.Z>W.ForestCeiling?3:11);++Attempt){
            const auto P=Floor(R.Center+FVector(S.FRandRange(-.455,.455)*Spacing,S.FRandRange(-.455,.455)*Spacing,0.));
            if(NearUse(P,155.) || TrailDistance(R,P)<305.)continue;
            if(Creeks.ContainsByPredicate([&](const auto& Stream){return Stream.Bed(P,Dry(P))<Dry(P)-2.;}))continue;
            const FVector2D A(P);
            if(Solids.ContainsByPredicate([&](const auto& B){return B.ExpandBy(270.).IsInsideOrOn(A);}))continue;
            const bool Trees=P.Z<W.ForestCeiling && (W.Peaks.IsEmpty() || S.FRand()>.13);
            FBox2D Extent(ForceInit);
            const int Count=Trees?S.RandRange(3,7):S.RandRange(3,8);
            const bool Aspen=(Form(R)==AspenGlade || Form(R)==HighMeadow || Form(R)==FernHollow) && S.FRand()<.65;
            for(int I=0;I<Count;++I){
                const auto At=Floor(P+FVector(S.FRandRange(-131.,131.),S.FRandRange(-125.,125.),0.));const auto Q=FVector2D(At);
                if(Trees){
                    const double H=S.FRandRange(447.,1090.)*(1.-.52*FMath::SmoothStep(W.ForestCeiling-590.,W.ForestCeiling,At.Z));
                    Tree(At,H,Aspen,I==0 && !Aspen);
                    Extent+=Q-FVector2D(H*.033);Extent+=Q+FVector2D(H*.033);
                }else{
                    const double H=S.FRandRange(24.,122.),W0=S.FRandRange(36.,108.);
                    const auto B=Stones.Boulder(S,At,{W0,W0*S.FRandRange(.55,.91),H},Tint(119,127,129));
                    Extent+=FVector2D(B.Min);Extent+=FVector2D(B.Max);
                }
            }
            Solids.Add(Extent);++Islands;
        }
        for(const auto& Fixture:Interiors[Room].Fixtures){
            const auto P=Floor(Fixture.Center);
            if(NearUse(P,25.))continue;
            if(P.Z>W.ForestCeiling+90. || Fixture.Model==Outcrop || Fixture.Model==Cairn){
                for(int K=0;K<5;++K){const auto At=Floor(P+T*S.FRandRange(-48.,48.)+D*S.FRandRange(-42.,42.));Stones.Boulder(S,At,{59.,48.,S.FRandRange(44.,136.)},Tint(128,134,132));}
            }else if(Fixture.Model==Camp || Fixture.Model==Lookout){
                const auto A=P-D*75.,B=P+D*75.,Peak=Up*126.;
                for(int Side:{-1,1}){const auto Wing=T*(Side*82.);
                    Details.Tri(A+Peak,B+Peak,B+Wing,Tint(175,112,61));Details.Tri(A+Peak,B+Wing,A+Wing,Tint(160,103,58));
                    Details.Rod(A+Peak,A+Wing,4.,4.,Tint(110,90,65));}
            }else if(Fixture.Model==BridgeLog || Fixture.Model==Snag){
                const auto Q=Fixture.Model==Snag?P+Up*255.+D*45.:Floor(P+D*128.)+Up*37.;
                Trunks.Rod(P-D*55.+Up*21.,Q,35.,17.,Tint(112,95,72),11);
            }else if(Fixture.Model!=Wildflowers){
                for(int K=0;K<3;++K)Tree(P+D*(K-1)*50.,S.FRandRange(451.,844.),Fixture.Model==Aspens,K==1);
            }
        }
        // Ground-level bilberry, lupines, and blades follow local clearings
        // instead of appearing above the bed of a creek or a snowy wind slab.
        for(int J=0;J<145;++J){
            const auto P=Floor(R.Center+FVector(S.FRandRange(-.47,.47)*Spacing,S.FRandRange(-.47,.47)*Spacing,0.));
            if(P.Z>W.ForestCeiling+170. || TrailDistance(R,P)<112. || Creeks.ContainsByPredicate([&](const auto& Stream){return Stream.Bed(P,Dry(P))<Dry(P)-1.;}))continue;
            const double H=S.FRandRange(12.,31.);
            for(int K=0;K<11;++K){
                const double A=K*2.4;const FVector Leaf(FMath::Cos(A),FMath::Sin(A),0.),Side(-Leaf.Y,Leaf.X,0.);
                const auto Root=Floor(P+Leaf*(K*2.1))+Up*1.4,Tip=Root+Leaf*H+Up*(H*.72);
                Details.Tri(Root-Side*2.3,Root+Side*2.3,Tip,Tint(110,142,78));
                if(K%3==0 && J%4==0)Details.Rod(Tip,Tip+Up*8.,2.5,1.,Tint(135,128,173),5);
            }
        }
        // A backed trailhead remains useful on slopes and displays all services
        // placed here by the normal run economy.
        // Short individual sleepers are set into the bench. Posts carry the canopy past the decking.
        for(int Slat=0;Slat<10;++Slat)
            Box(F::Oak,Pad+D*(-56.+Slat*19.)+Up*5.,{18.4,265.,22.},D.Rotation(),true);
        for(int Hand:{-1,1}){
            const auto Base=Floor(Pad-D*47.+T*(Hand*119.))-Up*14.;
            const auto Crown=Pad-D*47.+T*(Hand*119.)+Up*225.;
            Box(F::Walnut,(Base+Crown)*.5,{16.,16.,Crown.Z-Base.Z},D.Rotation(),true);
        }
        Box(F::DarkWood,Pad-D*49.+Up*226.,{88.,279.,8.},FRotator(-8.,D.Rotation().Yaw,0.));
        Box(F::DarkWood,Pad-D*48.+Up*105.,{12.,242.,192.},D.Rotation(),true);
        Box(F::Petrol,Pad-D*43.+Up*200.,{13.,245.,30.},D.Rotation());
        Lettering(R.Center.Z>W.ForestCeiling?TEXT("ALPINE RESCUE CACHE"):TEXT("NATIONAL FOREST  /  TRAIL CACHE"),Pad-D*34.+Up*200.,D.Rotation().Yaw,9.5,FColor(238,224,193));
        if(Room==Layout.StartingRoom)BuildReserveSign(Room);
        if(const auto* Peak=W.Peaks.FindByPredicate([&](const auto& K){return K.Slot==R.Slot;})){
            // Survey stones stand on the real crown. The orange wind pennant
            // can be picked out on the skyline from the neighbouring saddle.
            const auto P=Floor(Peak->Crown+FVector(Peak->Axis*184.,0.));
            FBox BoundsOfCairn(ForceInit);double H=0.;
            for(int K=0;K<5;++K){
                const double Radius=58.-K*8.;
                BoundsOfCairn+=Stones.Boulder(S,P+Up*H,{Radius,Radius*.84,Radius*.55},Tint(132,138,140));H+=Radius*.51;
            }
            Solids.Emplace(FVector2D(BoundsOfCairn.Min),FVector2D(BoundsOfCairn.Max));
            const auto Tip=P+Up*(H+116.);
            Details.Rod(P+Up*H,Tip,3.7,3.,Tint(139,129,109),8);
            const auto Fold=Tip+FVector(W.RainDirection*31.,-3.),Tail=Fold+FVector(W.RainDirection*32.,-11.);
            Details.Tri(Tip,Tip-Up*28.,Fold,Tint(218,88,50));Details.Tri(Tip-Up*28.,Fold-Up*25.,Fold,Tint(206,72,46));
            Details.Tri(Fold,Fold-Up*25.,Tail,Tint(223,93,53));
        }
        Interiors[Room].IncludeNatureRocks(Solids);
        if(Nearest && Nearest->Slot==R.Slot){
            FVector Gateway=Nearest->Crown;double Low=DBL_MAX;
            for(const auto& G:Layout.Passages)if((G.A==Room || G.B==Room) && G.Mid().Z<Low){
                const auto Unit=FMotelLayout::Normal(G.SideA);
                Gateway=G.A==Room?G.MouthA-Unit*220.:G.MouthB+Unit*220.;Low=G.Mid().Z;
            }
            TArray<FVector> Legs;
            if(Interiors[Room].Route(Gateway+Up*88.,Nearest->Crown+Up*88.,Legs)){
                double Next=209.;auto From=Gateway;
                for(const auto& To:Legs){
                    const double Length=FVector::Dist2D(From,To);if(Length<1.)continue;
                    const auto Dir=(To-From).GetSafeNormal2D();const FVector Off(-Dir.Y,Dir.X,0.);
                    while(Next<Length){
                        const auto Stake=Floor(FMath::Lerp(From,To,Next/Length)+Off*89.);
                        Details.Rod(Stake-Up*3.,Stake+Up*120.,2.8,2.2,Tint(107,106,98),6);
                        Details.Rod(Stake+Up*94.,Stake+Up*121.,3.1,2.7,Tint(210,83,49),6);
                        Details.Tri(Stake+Up*116.,Stake+Up*100.,Stake+Up*108.+FVector(W.RainDirection*25.,0.),Tint(203,78,43));
                        Next+=580.;
                    }
                    Next-=Length;From=To;
                }
            }
        }
        Submit(Forest,Plain,false,TEXT("TimberlineFoliage"));Submit(Trunks,Plain,true,TEXT("TimberlineTrunks"));
        Submit(Stones,Granite,true,TEXT("TimberlineWildRock"));Submit(Details,Plain,false,TEXT("TimberlineUndergrowth"));
        Submit(Schist,Snow,true,TEXT("TimberlineWildStrata"));Submit(SnowLips,Snow,false,TEXT("TimberlineWildCornice"));
    }
    // A dense forest continues beyond the playable woods; true peaks and
    // high alpine seeds have a sparse treeline or none at all.
    FMesh HorizonTrees;
    if(!W.AlpineOnly){
        for(int I=0;I<5100;++I){
            const auto P=Floor({Draw.FRandRange(X0*Step-5900.,X1*Step+5900.),Draw.FRandRange(Y0*Step-5900.,Y1*Step+5900.),0.});
            const auto Slot=FIntPoint(FMath::RoundToInt(P.X/Spacing),FMath::RoundToInt(P.Y/Spacing));
            if(Parcels.Contains(Slot) || P.Z>W.ForestCeiling-100. || Noise(P.X/810.,P.Y/770.)<-.14)continue;
            // Limit the near forest to the physical grid so its roots coincide
            // with the triangle surface. The farther ring is a forest canopy.
            if(P.X<X0*Step || P.X>X1*Step || P.Y<Y0*Step || P.Y>Y1*Step)continue;
            const double H=Draw.FRandRange(290.,815.);
            HorizonTrees.Pine(Draw,P-Up*7.,H,true);
        }
        Submit(HorizonTrees,Plain,false,TEXT("TimberlineWildOuterWoods"));
    }
}
