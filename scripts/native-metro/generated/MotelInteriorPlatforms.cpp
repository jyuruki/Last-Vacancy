#include "MotelInterior.h"

bool FMotelInterior::UpperRoute(FVector A,FVector B,TArray<FVector>& Marks) const
{
    if(Platforms.IsEmpty())return false;
    const FVector2D From(A),To(B);
    TArray<FBox2D,TInlineAllocator<8>> Areas;
    TArray<int,TInlineAllocator<8>> Parent,Queue;
    TArray<FVector2D,TInlineAllocator<8>> Port;
    for(const auto& Surface:Platforms)
    {
        const int i=Areas.Add(FBox2D(FVector2D(Surface.Min),FVector2D(Surface.Max)));
        Parent.Add(-1);Port.Add(FVector2D::ZeroVector);
        if(Areas[i].ExpandBy(26.).IsInsideOrOn(From)){Parent[i]=i;Queue.Add(i);}
    }
    for(int n=0;n<Queue.Num();++n)
    {
        const int i=Queue[n];
        if(Areas[i].ExpandBy(26.).IsInsideOrOn(To))
        {
            TArray<FVector2D,TInlineAllocator<8>> Gates;
            for(int j=i;Parent[j]!=j;j=Parent[j]){
                const int Prev=Parent[j];const FVector2D Gate=Port[j];
                if(FMotelLayout::IsDistrict(Type)){
                    // Straighten the approach to inside corners. A zero-radius line can
                    // round a concave balcony corner that a 70 cm capsule cannot.
                    const FBox2D Overlap(FVector2D::Max(Areas[j].Min,Areas[Prev].Min),FVector2D::Min(Areas[j].Max,Areas[Prev].Max));
                    const bool CrossX=Overlap.GetSize().X<Overlap.GetSize().Y;
                    const auto Delta=Areas[j].GetCenter()-Areas[Prev].GetCenter();
                    const FVector2D Normal=CrossX?FVector2D(FMath::Sign(Delta.X),0.):FVector2D(0.,FMath::Sign(Delta.Y));
                    Gates.Add(Gate+Normal*64.);
                    // Pursuit asks for a new route on every tick. Once lined up in the
                    // doorway, keep crossing instead of steering back to the approach mark.
                    const FVector2D Across(-Normal.Y,Normal.X);
                    const double SafeWidth=.5*(CrossX?Overlap.GetSize().Y:Overlap.GetSize().X)-36.;
                    const bool Entering=Parent[Prev]==Prev && FVector2D::DotProduct(From-Gate,Normal)>=-64. &&
                        FMath::Abs(FVector2D::DotProduct(From-Gate,Across))<SafeWidth;
                    if(!Entering)Gates.Add(Gate-Normal*64.);
                }else Gates.Add(Gate);
            }
            for(int j=Gates.Num()-1;j>=0;--j)Marks.Add(FVector(Gates[j],Platforms[0].Min.Z));
            Marks.Add(FVector(To,Platforms[0].Min.Z));return true;
        }
        for(int j=0;j<Areas.Num();++j)if(Parent[j]<0 && Areas[i].Intersect(Areas[j]))
        {
            const FVector2D Lo=FVector2D::Max(Areas[i].Min,Areas[j].Min),Hi=FVector2D::Min(Areas[i].Max,Areas[j].Max);
            if(FMath::Max(Hi.X-Lo.X,Hi.Y-Lo.Y)<95.)continue;
            Parent[j]=i;Port[j]=(Lo+Hi)*.5;Queue.Add(j);
        }
    }
    return false;
}
void FMotelInterior::BuildPlatformEdges(const FMotelLayout::FRoom& Room)
{
    GuardEdges.Reset();
    if(Platforms.IsEmpty())return;
    TArray<double> Xs,Ys;
    for(const auto& P:Platforms){Xs.AddUnique(P.Min.X);Xs.AddUnique(P.Max.X);Ys.AddUnique(P.Min.Y);Ys.AddUnique(P.Max.Y);}
    for(const auto& S:Stairs)
    {
        const FVector D=S.ExitDir(),Side(-D.Y,D.X,0);
        const FVector Left=S.Top-Side*(S.Width*.5+2.),Right=S.Top+Side*(S.Width*.5+2.);
        if(FMath::Abs(Side.X)>.5){Xs.AddUnique(Left.X);Xs.AddUnique(Right.X);}
        else{Ys.AddUnique(Left.Y);Ys.AddUnique(Right.Y);}
    }
    Xs.Sort();Ys.Sort();
    const double H=Platforms[0].Min.Z;
    const auto Covered=[&](FVector P)
    {return Platforms.ContainsByPredicate([&](const FPlatform& F){return P.X>=F.Min.X && P.X<=F.Max.X && P.Y>=F.Min.Y && P.Y<=F.Max.Y;});};
    const auto SideEdges=[&](const TArray<double>& Fixed,const TArray<double>& Span,bool AlongX)
    {
        const FVector Tangent=AlongX?FVector::ForwardVector:FVector::RightVector,Normal=AlongX?FVector::RightVector:FVector::ForwardVector;
        for(double Line:Fixed)
        {
            for(int i=1;i<Span.Num();++i)
            {
                const FVector A=Tangent*Span[i-1]+Normal*Line+FVector(0,0,H),B=Tangent*Span[i]+Normal*Line+FVector(0,0,H);
                const FVector M=(A+B)*.5;
                const bool Plus=Covered(M+Normal*1.),Minus=Covered(M-Normal*1.);
                if(Plus==Minus || FVector::Dist2D(A,B)<.15)continue;
                if((AlongX?Room.Half.Y-FMath::Abs(M.Y-Room.Center.Y):Room.Half.X-FMath::Abs(M.X-Room.Center.X))<29.)continue;
                const FVector Face=Plus?Normal:-Normal;
                if(Stairs.ContainsByPredicate([&](const FStair& S)
                {
                    return FVector::DotProduct(S.ExitDir(),Face)>.95 && FMath::Abs(FVector::DotProduct(M-S.Top,Normal))<2.
                    && FMath::Abs(FVector::DotProduct(M-S.Top,Tangent))<S.Width*.5+2.1;
                }))continue;
                if(GuardEdges.Num() && GuardEdges.Last().B.Equals(A,.1) && GuardEdges.Last().Inward.Equals(Face,.01))
                    GuardEdges.Last().B=B;
                else GuardEdges.Add({A,B,Face});
            }
        }
    };
    SideEdges(Ys,Xs,true);SideEdges(Xs,Ys,false);
}
