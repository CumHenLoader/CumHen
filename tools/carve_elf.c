#include <stdio.h>
#include <stdint.h>
#include <string.h>
#include <stdlib.h>

/* carve embedded ELF64 images from a kernel dump */

static uint64_t rd64(const uint8_t *b){uint64_t v=0;for(int i=7;i>=0;i--)v=(v<<8)|b[i];return v;}
static uint32_t rd32(const uint8_t *b){return (uint32_t)b[0]|(uint32_t)b[1]<<8|(uint32_t)b[2]<<16|(uint32_t)b[3]<<24;}
static uint16_t rd16(const uint8_t *b){return (uint16_t)(b[0]|b[1]<<8);}

int main(int argc,char**argv){
    if(argc<4){fprintf(stderr,"usage: %s dump.bin 0xOFFSET out.bin\n",argv[0]);return 1;}
    uint64_t off=strtoull(argv[2],0,0);
    FILE*f=fopen(argv[1],"rb"); if(!f){perror("open");return 1;}
    fseek(f,0,SEEK_END); long sz=ftell(f);
    if((long)off+64>sz){fprintf(stderr,"offset past end\n");return 1;}
    fseek(f,(long)off,SEEK_SET);
    uint8_t h[64]; fread(h,1,64,f);
    if(memcmp(h,"\x7f""ELF",4)||h[4]!=2||rd16(h+18)!=0x3E){fprintf(stderr,"not a valid x86-64 ELF64 at offset\n");return 1;}
    uint16_t phnum=rd16(h+0x38), phentsize=rd16(h+0x36);
    uint64_t phoff=rd64(h+0x20);
    uint64_t end=64;
    for(int i=0;i<phnum;i++){
        uint8_t p[64]; fseek(f,(long)(off+phoff+i*phentsize),SEEK_SET); if(fread(p,1,64,f)!=64) break;
        uint64_t poff=rd64(p+8), pfsz=rd64(p+32);
        if(poff+pfsz>end) end=poff+pfsz;
    }
    if((long)off+end>sz){fprintf(stderr,"carve end past file: need 0x%llX\n",(unsigned long long)end);return 1;}
    printf("valid ELF64: entry=0x%llX phnum=%u span=0x%llX\n",(unsigned long long)rd64(h+0x18),phnum,(unsigned long long)end);
    FILE*o=fopen(argv[3],"wb"); if(!o){perror("out");return 1;}
    fseek(f,(long)off,SEEK_SET);
    uint8_t buf[1<<16]; uint64_t left=end;
    while(left){size_t n=left>sizeof(buf)?sizeof(buf):(size_t)left; if(fread(buf,1,n,f)!=n)break; fwrite(buf,1,n,o); left-=n;}
    fclose(o); fclose(f);
    printf("wrote %s (0x%llX bytes)\n",argv[3],(unsigned long long)end);
    return 0;
}
