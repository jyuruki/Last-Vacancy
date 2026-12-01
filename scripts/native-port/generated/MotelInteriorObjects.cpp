#include "MotelRoom.h"

void AMotelRoom::InteriorObjects(const FMotelInterior& P)
{
    using F=EFinish;
    const bool Diner=P.Type==FMotelLayout::Diner,Garage=P.Type==FMotelLayout::Workshop;
    const bool Laundry=P.Type==FMotelLayout::Laundry;
    for(const auto& V:P.Fixtures)
    {
        const FRotator Rotation(0,V.Yaw,0);
        const FVector A=Rotation.Vector(),N(-A.Y,A.X,0);
        const double L=FMath::Abs(A.X)>.5?V.Half.X:V.Half.Y;
        const double W=FMath::Abs(A.X)>.5?V.Half.Y:V.Half.X;
        const auto At=[&](double u,double v,double h){return V.Center+A*u+N*v+FVector(0,0,h);};
        const auto B=[&](F C,double u,double v,double h,double l,double w,double t,bool blocking=false)
        {Box(C,At(u,v,h),{l,w,t},Rotation,blocking);};
        const auto R=[&](F C,double u,double v,double h,double d,double z)
        {Shape(Round,C,At(u,v,h),{d,d,z});};
        const auto BallAt=[&](F C,double u,double v,double h,double l,double w,double z)
        {Shape(Ball,C,At(u,v,h),{l,w,z},Rotation);};
        const int Model=V.Model;
        if(Model>=20){BuildFeatureProp(P.Type,V);continue;}
        if(Diner && (Model==0 || Model==4))
        {
            // Ribbed vinyl, a pedestal table, menus and two mismatched cups.
            B(F::Walnut,0,0,19,2*L-3,2*W-3,37,true);
            B(F::Maroon,0,W*.32,49,L*1.93,W*1.25,19);
            B(F::Leather,0,W*.85,78,L*1.95,W*.22,64);
            for(double k=-L+13;k<L-9;k+=18)B(F::Maroon,k,W*.69,79,3,6,49);
            R(F::Steel,0,-W*.58,59,9,89);
            B(F::Cream,0,-W*.56,89,L*1.22,W*.85,5);
            for(int s:{-1,1}){R(F::White,s*L*.31,-W*.52,98,9,13);R(F::DarkWood,s*L*.31,-W*.52,104,6,1);}
            B(F::Petrol,-L*.17,-W*.38,100,15,4,17);
        }
        else if(Diner && (Model==1 || Model==6))
        {
            B(F::Petrol,0,0,48,L*2,W*2,96,true);B(F::Cream,0,0,100,L*2,W*2,8);
            for(int s:{-1,1}){R(F::Steel,s*L*.63,W*.32,130,24,48);BallAt(F::Coal,s*L*.63,W*.32,155,24,24,7);B(F::Brass,s*L*.63,W*.32-13,124,5,11,5);}
            B(F::Steel,0,0,109,L*.92,W*1.55,8);
            for(int s:{-1,1})for(int t:{-1,1})B(F::Brass,s*L*.43,t*W*.69,127,2.5,2.5,32);
            B(F::Cream,0,0,146,L*.94,W*1.55,5);
            for(int s:{-1,1}){R(F::White,s*L*.23,0,115,23,2);BallAt(F::Tobacco,s*L*.23,0,120,21,21,11);}
        }
        else if(Diner)
        {
            const bool Cooler=Model==5;
            B(Cooler?F::Jade:F::Steel,0,0,Cooler?77:46,2*L,2*W,Cooler?154:92,true);
            B(F::Coal,0,0,Cooler?158:94,2*L-5,2*W-5,5);
            for(int s:{-1,1})
            {
                if(Cooler)
                {
                    B(F::BlueGlass,s*L*.49,-W-.5,92,L*.85,3,99);
                    B(F::Steel,s*L*.14,-W-3,83,3,5,27);
                    for(int y=0;y<3;++y)B(F::Moon,s*L*.49,-W-2,70+y*24,L*.66,1,1);
                }
                else
                {
                    R(F::Coal,s*L*.49,0,100,34,4);R(F::Steel,s*L*.49,0,107,31,13);
                    B(F::DarkWood,s*L*.48,-W+1,77,L*.76,3,15);
                    for(int z=0;z<3;++z)R(F::White,s*L*.40,-W*.49,100+z*3,17,2);
                }
            }
            if(!Cooler){B(F::Steel,0,W*.58,159,L*1.64,26,16);Pipe(F::Steel,At(0,W*.58,160),At(0,W*.58,233),25);}
        }
        else if(Garage && (Model==0 || Model==4))
        {
            // A stripped motor on a two-post hydraulic lift, with a hanging chain and work lamp.
            B(F::Coal,0,0,8,2*L,2*W,16,true);
            for(int s:{-1,1})
            {
                B(F::Rust,s*L*.76,0,105,18,25,194,true);
                B(F::Steel,s*L*.76,0,173,22,27,8);
                B(F::Brass,s*L*.55,0,62,L*.44,15,11);
                for(int c=0;c<7;++c)B(F::Coal,s*L*.76,-15,38+c*14,9,2,5);
            }
            B(F::Petrol,0,0,83,L*.98,W*1.20,39,true);
            for(int i=-2;i<3;++i){R(F::Steel,i*L*.16,0,110,18,25);R(F::Coal,i*L*.16,0,124,21,6);}
            Pipe(F::Rust,At(-L*.42,W*.50,104),At(L*.45,W*.50,104),9);
            B(F::Brass,0,0,201,L*1.63,12,9);
            Pipe(F::Steel,At(L*.27,0,195),At(L*.27,0,139),3);
        }
        else if(Garage && (Model==1 || Model==3))
        {
            B(F::Walnut,0,0,45,2*L,W*1.7,90,true);B(F::Oak,0,0,96,2*L,2*W,10);
            B(F::Petrol,0,W*.8,150,2*L,7,98);
            for(int j=-4;j<=4;++j)
            {
                const double x=j*L*.18;
                Pipe(F::Steel,At(x,W*.66,162),At(x+4,W*.66,135+(j%3)*5),3.5);
                Shape(Round,F::Brass,At(x,W*.65,164),{7,7,3},FRotator(0,V.Yaw,90));
            }
            B(F::Rust,-L*.52,-W*.35,112,L*.46,24,29);
            B(F::Dust,-L*.46,-W*.4,129,31,19,6);
        }
        else if(Garage)
        {
            B(F::Steel,0,0,8,L*2,W*2,16,true);
            for(int s:{-1,1})
            {
                if(Model==5)
                {
                    R(F::Petrol,s*L*.47,0,62,2*W*.82,108);for(int h:{11,37,88,113})R(F::Steel,s*L*.47,0,h,2*W*.85,4);
                    Pipe(F::Brass,At(s*L*.47,0,111),At(s*L*.47,0,142),7);
                }
                else for(int j=0;j<3;++j)
                {
                    R(F::Coal,s*L*.48,0,22+j*20,2*W*.89,18);
                    R(F::Steel,s*L*.48,0,32+j*20,W*.71,2);
                    R(F::DarkWood,s*L*.48,0,33+j*20,W*.39,2);
                }
            }
        }
        else if(Laundry && Model%3==0)
        {
            B(F::Cream,0,0,65,2*L,2*W,129,true);
            for(int s:{-1,1})
            {
                B(F::Steel,s*L*.5,-W,65,L*.94,5,111);
                for(int j=0;j<3;++j)Shape(Round,j==0?F::Coal:j==1?F::Steel:F::BlueGlass,At(s*L*.5,-W-4-j*2,59),{67.-j*7,67.-j*7,5},FRotator(0,V.Yaw,90));
                B(F::Jade,s*L*.57,-W-5,114,L*.34,2,8);
            }
        }
        else if(Laundry)
        {
            B(F::Steel,0,0,5,2*L,2*W,10,true);
            for(int s:{-1,1})for(int t:{-1,1})B(F::Steel,s*(L-4),t*(W-4),84,5,5,168,true);
            for(int j=0;j<3;++j)
            {
                B(F::Walnut,0,0,23+j*54,L*1.96,W*1.94,5);
                for(int z=0;z<4;++z)for(int s:{-1,1})
                    B((s+j)%2?F::Cream:F::Teal,s*L*.47,0,29+j*54+z*5,L*.76-z*2,W*1.53-z,5);
            }
        }
        else if(Model%2==0)
        {
            B(F::Coal,0,0,21,2*L,2*W,42,true);B(F::Petrol,0,0,61,L*1.85,W*1.62,43,true);
            for(int j=-2;j<=2;++j)
            {
                R(F::Steel,j*L*.32,0,108,29,54);for(int h:{89,102,117,128})R(F::Coal,j*L*.32,0,h,33,4);
            }
            Pipe(F::Rust,At(-L*.78,0,141),At(L*.8,0,141),12);
        }
        else
        {
            B(F::Petrol,0,0,90,2*L,2*W,180,true);
            for(int s:{-1,1})
            {
                B(F::Dust,s*L*.5,-W,116,L*.85,5,86);
                for(int k=-1;k<=1;++k)
                {
                    BallAt(k%2?F::Rust:F::Jade,s*L*.5+k*16,-W-4,130,7,5,7);
                    B(F::Coal,s*L*.5+k*16,-W-5,103,6,8,17);
                }
            }
        }
    }
}
