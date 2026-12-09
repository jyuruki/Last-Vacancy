#pragma once
#include "shim/CoreMinimal.h"

// Standard raw LZ4 block encoding. The JSON envelope supplies the exact decoded
// length, so no frame header, checksum or platform-dependent integer layout is
// involved. Float/index input bytes are preserved losslessly.
inline TArray<uint8> NativeLZ4Block(const uint8* src,size_t length){
 TArray<uint8> out;
 if(!length)return out;
 out.Reserve(int(length+length/255+16));
 std::array<uint32,65536> table{};
 auto word=[&](size_t at){uint32 value;std::memcpy(&value,src+at,4);return value;};
 auto hash=[](uint32 value){return(value*2654435761u)>>16;};
 auto extra=[&](size_t value){while(value>=255){out.Add(uint8(255));value-=255;}out.Add(uint8(value));};
 auto sequence=[&](size_t anchor,size_t cursor,size_t reference,size_t match){
  const size_t literals=cursor-anchor,tail=match-4;
  out.Add(uint8((std::min<size_t>(15,literals)<<4)|std::min<size_t>(15,tail)));
  if(literals>=15)extra(literals-15);
  out.insert(out.end(),src+anchor,src+cursor);
  const uint32 offset=uint32(cursor-reference);out.Add(uint8(offset&255));out.Add(uint8(offset>>8));
  if(tail>=15)extra(tail-15);
 };
 size_t anchor=0,cursor=0;
 // LZ4 interoperability constraints: at least five final literal bytes; the
 // final match must begin at least twelve bytes before the end of the block.
 while(cursor+12<=length){
  const uint32 value=word(cursor),slot=hash(value),previous=table[slot];table[slot]=uint32(cursor+1);
  if(!previous){++cursor;continue;}
  const size_t reference=previous-1;
  if(cursor-reference>65535||word(reference)!=value){++cursor;continue;}
  size_t match=4;while(cursor+match<length-5&&src[reference+match]==src[cursor+match])++match;
  sequence(anchor,cursor,reference,match);cursor+=match;anchor=cursor;
  if(cursor>=2&&cursor+4<=length){table[hash(word(cursor-2))]=uint32(cursor-1);table[hash(word(cursor-1))]=uint32(cursor);}
 }
 const size_t literals=length-anchor;out.Add(uint8(std::min<size_t>(15,literals)<<4));
 if(literals>=15)extra(literals-15);out.insert(out.end(),src+anchor,src+length);
 return out;
}
