#include "MotelInterior.h"
#include "MotelDestination.h"

bool FMotelInterior::PlanThroughDeck(const FMotelLayout::FRoom& R,TArray<FBox2D>& Reserved,TArray<FVector>& Anchors,EStairForm Form)
{
    using namespace MotelDestination;
    const auto& D=DesignForModule(R.Module,R.District);
    const bool Stars=R.Module==FMotelLayout::MotelWing && D.Hero==EProp::Telescope;
    const double HeightBias=D.Bypass==EBypass::FlankingAisles?19.:D.Bypass==EBypass::IslandTurn?-15.:D.Bypass==EBypass::OuterWalk?12.:0.;
    const double PlannedHeight=Stars?155.:(Form==SupperStair?84.:Form==LoadingRamp?110.:144.)+HeightBias;
    const double H=Outside(D.Building)?PlannedHeight:FMath::Min(double(R.Height)-198.,PlannedHeight);
    const double W=Form==SupperStair?209.:152.,Run=Form==LoadingRamp?282.:Form==SupperStair?165.:230.;
    const FBox2D Bounds=FBox2D(Lower,Upper).ExpandBy(-86.);
    TArray<FBox2D> Decks;
    TArray<FStair> Runs;
    const auto Stair=[&](FVector Top,FVector Direction,double FlightLength){
        auto& S=Runs.AddDefaulted_GetRef();Top.Z=R.Center.Z+H;
        S.Top=Top;S.Foot=FVector(Top.X,Top.Y,R.Center.Z)+Direction*FlightLength;
        S.Form=Form;S.FootWidth=S.Width=W;S.Path={S.Foot,S.Top};};
    const auto FlightZone=[&](const FStair& S,double Landing){
        const FVector Side=FVector::CrossProduct(FVector::UpVector,S.EntryDir())*(W*.5+3.);
        FBox2D B(ForceInit);for(double Sign:{-1.,1.}){B+=FVector2D(S.Foot-S.EntryDir()*Landing+Side*Sign);B+=FVector2D(S.Top+Side*Sign);}return B;};
    const auto Check=[&](const FBox2D& B,bool Observatory){
        if(!Bounds.IsInsideOrOn(B.Min) || !Bounds.IsInsideOrOn(B.Max) || B.ExpandBy(85.).IsInsideOrOn(FVector2D(R.Center)))return false;
        if(Reserved.ContainsByPredicate([&](const FBox2D& V){return V.Intersect(B.ExpandBy(21.));}))return false;
        if(Obstacles.ContainsByPredicate([&](const FBox2D& V){return V.Intersect(B.ExpandBy(46.));}))return false;
        return !Masses.ContainsByPredicate([&](const auto& M){return !(Observatory && M.Island) && M.Touches(B,48.);});
    };
    const auto Commit=[&](bool Telescope){
        for(const auto& G:Decks)if(!Check(G,Telescope))return false;
        for(const auto& S:Runs)if(!Check(FlightZone(S,104.),Telescope))return false;
        for(const auto& G:Decks){
            Platforms.Add({FVector(G.Min,R.Center.Z+H),FVector(G.Max,R.Center.Z+H)});Obstacles.Add(G);Reserved.Add(G.ExpandBy(57.));}
        for(const auto& S:Runs){
            Stairs.Add(S);Obstacles.Add(FlightZone(S,0.));Reserved.Add(FlightZone(S,112.).ExpandBy(52.));Anchors.Add(S.Approach());}
        DeckMin=Platforms[0].Min;DeckMax=Platforms[0].Max;LookoutMin=Platforms.Last().Min;LookoutMax=Platforms.Last().Max;
        BuildPlatformEdges(R);
        if(Form==SupperStair)GuardEdges.Reset();
        return true;
    };
    const auto Rectangle=[](FVector A,FVector B){FBox2D Box(ForceInit);Box+=FVector2D(A);Box+=FVector2D(B);return Box;};
    if(Stars){
        for(const auto& Mass:Masses)if(Mass.Island){
            FBox2D Drum(ForceInit);for(const auto V:Mass.Footprint)Drum+=V;
            const auto E=Drum.GetExtent();const FVector Middle(Drum.GetCenter(),0.);
            const int Away=Middle.Y>R.Center.Y?1:-1;
            for(int Hand:{Away,-Away}){
                Axis=FVector::ForwardVector;Out=FVector(0,Hand,0.);
                const auto At=[&](double U,double V){return Middle+Axis*U+Out*V;};
                // A continuous horseshoe hugs the instrument house. Each arm has its own
                // stair, and the floor-level path crosses the front of the drum.
                for(double Breadth:{164.,146.}){
                    const double X=E.X+6.,Y=E.Y+5.;
                    Decks={Rectangle(At(-X-Breadth,-Y),At(-X,Y+Breadth)),Rectangle(At(-X,Y),At(X,Y+Breadth)),
                        Rectangle(At(X,-Y),At(X+Breadth,Y+Breadth))};
                    Runs.Reset();Stair(At(-X-Breadth*.5,-Y),-Out,Run);Stair(At(X+Breadth*.5,-Y),-Out,Run);
                    if(Commit(true))return true;
                }
            }
        }
    }
    const int Variant=D.Route==ERoute::Crossroad || D.Route==ERoute::Diagonal?1:
        D.Route==ERoute::Bays || D.Route==ERoute::Horseshoe?2:D.Route==ERoute::Stage || D.Route==ERoute::Chicane?3:0;
    for(double Scale:{1.,.80,.65})for(FVector2D Offset:{FVector2D(0,.53),{0,-.53},{.51,0},{-.51,0},{.25,.44},{-.27,-.44},{.26,-.51},{-.22,.50}})
    {
        const FVector Mid=R.Center+FVector(Offset*R.Half,0.);
        for(int Turn=0;Turn<4;++Turn){
            Axis=FMotelLayout::Normal(Turn<2?Turn:Turn==2?2:3);
            Out=FVector::CrossProduct(FVector::UpVector,Axis);
            const auto At=[&](double U,double V){return Mid+Axis*U+Out*V;};
            const double LengthBias=D.Bypass==EBypass::OuterWalk?93.:D.Bypass==EBypass::NarrowSpur?-42.:D.Bypass==EBypass::Crosscut?49.:0.;
            const double X=((Form==SupperStair?329.:318.)+LengthBias)*Scale,Y=Form==SupperStair?141.:101.;
            Decks={Rectangle(At(-X,-Y),At(X,Y))};Runs.Reset();
            // Three catwalk shapes connect offset landings to the lower bypass.
            if(D.Section==ESection::Terraces || D.Section==ESection::TwinCourts){
                const double Arm=186.*Scale;
                Decks.Add(Rectangle(At(-X,-Y-Arm),At(-X+2.*Y,-Y)));
                Decks.Add(Rectangle(At(X-2.*Y,Y),At(X,Y+Arm)));
                Stair(At(-X+Y,-Y-Arm),-Out,Run);Stair(At(X-Y,Y+Arm),Out,Run);
            }else if(D.Section==ESection::Cloister || D.Section==ESection::Horseshoe){
                const double Arm=193.*Scale;
                for(int Side:{-1,1}){
                    Decks.Add(Rectangle(At(Side*X,Y),At(Side*(X-2.*Y),Y+Arm)));
                    Stair(At(Side*(X-Y),Y+Arm),Out,Run);}
            }else if(D.Section==ESection::Switchyard || D.Section==ESection::Sawtooth){
                Decks.Add(Rectangle(At(-Y,Y),At(Y,Y+171.*Scale)));
                Stair(At(-X,0),-Axis,Run);Stair(At(0,Y+171.*Scale),Out,Run);
            }else if(Variant==0){Stair(At(-X,0),-Axis,Run);Stair(At(X,0),Axis,Run);}
            else if(Variant==3){Stair(At(-X+W*.56,-Y),-Out,Run);Stair(At(X-W*.56,Y),Out,Run);}
            else{
                const double Wing=Variant==1?197.*Scale:264.*Scale;
                Decks.Add(Rectangle(At(X-2.*Y,Y),At(X,Y+Wing)));
                Stair(At(-X,0),-Axis,Run);
                if(Variant==1)Stair(At(X-Y,Y+Wing),Out,Run);
                else Stair(At(X,Y+Wing-W*.5),Axis,Run);
            }
            if(Commit(false))return true;
        }
    }
    return false;
}

