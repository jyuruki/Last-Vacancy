// Layouts are expressed in usable shop space. A row is split into bays at
// human scale, with local stock facing the actual circulation path.
void FBuilding::Interior()
{
    if(Food(Trade)){Dining();return;}
    const double L=W-31.,H=Front-38.,T=Rear+38.,D=H-T,M=(T+H)*.5;
    const int S=(uint32(Lot.Seed)&128)?1:-1;
    int Serial=0;
    auto Run=[&](double A,double B,double Span,double Deep,int Facing,int Form){
        const bool Along=Facing%2!=0;
        const int N=FMath::Max(1,FMath::CeilToInt(Span/264.));
        const double Pitch=Span/N;
        for(int I=0;I<N;++I){
            const double Offset=(I+.5)*Pitch-Span*.5;
            Fixture(A+(Along?0.:Offset),B+(Along?Offset:0.),Along?Deep:Pitch-3.,Along?Pitch-3.:Deep,Facing,Serial++,Form);
        }
    };
    auto WallRow=[&](int Side,double Low,double High,double Depth=104.){
        Run(Side*(L-Depth*.5),(High+Low)*.5,High-Low,Depth,Side>0?1:3,0);
    };
    auto Cash=[&](int Side,double B){
        Run(Side*(L-111.),B,FMath::Min(214.,L-138.),108.,0,3);
    };
    auto Divider=[&](int Side,double B,double Reach){
        const double Width=L-Reach,Center=Side*(L+Reach)*.5;
        Box(Center,B,118.,Width,17,228,Trim,true);
        Box(Center,B,233.,Width,21,7,Oak);
        if(Detail){
            for(double V=9;V<Width;V+=24.)
                Box(Side*(Reach+V),B-10.,118.,5,5,214,Cedar);
            Tube(Center,B+10.,223.,Width-10.,3,3,Glow);
            if(Width>147.){
                Box(Center,B+10.,157.,98,4,143,Trim);
                Mesh.Print(At(Center,B+13.,157.),Y,91,136,Ad());
            }
        }
    };
    switch(Plan){
    case 0: // Staggered wings. Alternate sides twice before reaching the back.
        for(int J=0;J<2;++J){
            const int Side=J?-S:S;
            const double B=M+(J?-1.:1.)*D*.235;
            const double Reach=-L*.16;
            Run(Side*(L+Reach)*.5,B,L-Reach,116.,J?2:0,2);
        }
        WallRow(-S,M+66.,H);WallRow(S,T,M-75.);
        Cash(-S,T+66.);
        break;
    case 1: // Walk around a long double-sided bookcase or merchandise spine.
        for(int Side:{-1,1})WallRow(Side,T+167.,H);
        Run(0,M,D-405.,FMath::Clamp(2*(L-268.),104.,180.),S>0?1:3,2);
        Cash(S,T+71.);
        break;
    case 2: // Two separate salons with a framed opening right of centre.
        Divider(S,M,178.);Divider(-S,M,44.);
        Box(S*67,M,266.,228,19,69,Trim);
        for(int Side:{-1,1}){
            WallRow(Side,M+33.,H,128.);WallRow(Side,T+158.,M-32.);
        }
        Run(-S*(L+55.)*.5,M+71.,L-55.,109.,0,1);
        Cash(S,T+66.);
        break;
    case 3: // Small independent displays, arranged diagonally across a gallery.
        for(int Side:{-1,1})WallRow(Side,T+147.,H,99.);
        for(int J=-1;J<=1;++J)
            Run((J==0?-S:S)*FMath::Min(94.,L*.22),M+J*D*.285,140.,116.,J<0?2:0,1);
        Cash(-S,T+62.);
        break;
    case 4: // Deep one-sided workshop, open browsing space on the other side.
        WallRow(S,T+16.,H-16.,118.);
        WallRow(-S,T,H,145.);
        Run(S*(L-202.),M+D*.21,D*.39,142.,S>0?1:3,3);
        Run(S*(L-198.),M-D*.24,D*.38,125.,S>0?1:3,1);
        // Wide workshops have room to try a product or sit and browse.
        // Fit the seating against the opposite wall, outside the through path.
        if(L>418. && (Trade==Books || Trade==Manga || Trade==Records || Trade==Sneakers ||
            Trade==Apparel || Trade==Denim || Trade==Guitars || Trade==ComicCafe)){
            const double A=-S*(L-193.);
            Box(A,M,26.,86,227,44,Timber,true);
            Box(A-S*37.,M,76.,13,224,56,Accent);
            for(int J=-1;J<=1;++J)Box(A,M+J*74.,53.,78,71,11,Accent);
            Box(A,M+153.,36.,67,65,64,Oak,true);
            if(Detail){
                Box(A,M+153.,91.,4,4,48,Gold);
                Drum(A,M+153.,112.,24,15,21,Paper);
                Tube(A,M+153.,112.,28,28,4,Glow);
                if(Trade==Books || Trade==Manga || Trade==ComicCafe){
                    Box(A,M-74.,61.,25,35,4,Red);
                    Box(A,M-74.,63.,23,34,2,Paper);
                }
            }
        }
        if(Detail)for(int I=0;I<4;++I){
            const double B=M+D*(I-1.5)*.21;
            Box(S*(L-200.),B,264.,6,6,55,Ink);
            Tube(S*(L-200.),B,238.,37,37,7,Glow);
        }
        break;
    case 5: // Sawtooth browsing alcoves opening off a side aisle.
        WallRow(-S,T,H);
        for(int J=-1;J<=1;++J){
            const double B=M+J*D*.31,Reach=J==0?-15.:98.;
            Run(S*(L+Reach)*.5,B,L-Reach,100.,J<0?2:0,J==1?3:2);
        }
        break;
    case 6: // A perimeter showroom with a low central exhibition table.
        for(int Side:{-1,1}){
            WallRow(Side,T+156.,H,102.);
            if(Side==S)Cash(Side,T+65.);
            else Run(Side*(L+132.)*.5,T+62.,L-132.,119.,0,0);
        }
        Run(0,M,FMath::Min(252.,2*(L-248.)),182.,0,1);
        if(Detail){
            const double R=FMath::Min(124.,L-248.);
            for(int Side:{-1,1}){
                Tube(Side*R,M,252.,4,192.,4,Light);
                Tube(0,M+Side*96.,252.,2*R,4,4,Light);
                Box(Side*R,M,276.,3,3,46,Steel);
            }
        }
        break;
    default: // A shop within the shop. Enter a screened side room from the main aisle.
        WallRow(-S,T,H,128.);
        WallRow(S,T+150.,H,104.);
        for(int Side:{-1,1}){
            const double Length=D*.5-110.,B=M+Side*(110.+Length*.5);
            Box(S*62.,B,123.,13,Length,238,Trim,true);
            if(Detail){
                for(double K=8.;K<Length;K+=19.)Box(S*54.,B-Length*.5+K,123.,5,6,231,Oak);
                Mesh.Print(At(S*51.,B,151.),-S*X,81,122,Ad());
            }
        }
        Box(S*62.,M,266.,14,D,68,Trim);
        Cash(S,T+64.);
        break;
    }
}

