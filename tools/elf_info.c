#include <stdio.h>
#include <stdint.h>
#include <string.h>

typedef struct {
    uint64_t e_entry, e_phoff, e_shoff;
    uint16_t e_phnum, e_shnum;
} eh;

static uint64_t rd64(const uint8_t *b){uint64_t v=0;for(int i=7;i>=0;i--)v=(v<<8)|b[i];return v;}
static uint32_t rd32(const uint8_t *b){return (uint32_t)b[0]|(uint32_t)b[1]<<8|(uint32_t)b[2]<<16|(uint32_t)b[3]<<24;}

int main(int argc,char**argv){
    if(argc<2){fprintf(stderr,"usage: %s kernel.bin\n",argv[0]);return 1;}
    FILE*f=fopen(argv[1],"rb"); if(!f){perror("open");return 1;}
    fseek(f,0,SEEK_END); long sz=ftell(f); fseek(f,0,SEEK_SET);
    uint8_t h[64]; if(fread(h,1,64,f)!=64) return 1;
    if(memcmp(h,"\x7f""ELF",4)||h[4]!=2){fprintf(stderr,"not ELF64\n");return 1;}
    uint64_t entry=rd64(h+0x18), phoff=rd64(h+0x20), shoff=rd64(h+0x28);
    uint16_t phentsize=*(uint16_t*)(h+0x36), phnum=*(uint16_t*)(h+0x38);
    uint16_t shentsize=*(uint16_t*)(h+0x3A), shnum=*(uint16_t*)(h+0x3C);
    printf("ELF64 machine=0x%X entry=0x%016llX phoff=0x%llX phnum=%u shoff=0x%llX shnum=%u\n",
        *(uint16_t*)(h+0x12),(unsigned long long)entry,(unsigned long long)phoff,phnum,(unsigned long long)shoff,shnum);
    printf("file size = %ld (0x%lX)\n\nsegments:\n",sz,sz);
    uint64_t lo=~0ull,hi=0;
    for(int i=0;i<phnum;i++){
        uint8_t p[64];
        fseek(f,(long)(phoff+i*phentsize),SEEK_SET);
        fread(p,1,64,f);
        uint32_t type=rd32(p),flags=rd32(p+4);
        uint64_t off=rd64(p+8),vaddr=rd64(p+16),filesz=rd64(p+32),memsz=rd64(p+40);
        printf("  [%d] type=%u flags=%c%c%c off=0x%08llX vaddr=0x%016llX filesz=0x%llX memsz=0x%llX\n",
            i,type,(flags&4)?'R':'-',(flags&2)?'W':'-',(flags&1)?'X':'-',
            (unsigned long long)off,(unsigned long long)vaddr,
            (unsigned long long)filesz,(unsigned long long)memsz);
        if(filesz && vaddr<lo) lo=vaddr;
        if(filesz && vaddr+filesz>hi) hi=vaddr+filesz;
    }
    printf("\nvaddr span: 0x%016llX .. 0x%016llX (0x%llX bytes)\n",
        (unsigned long long)lo,(unsigned long long)hi,(unsigned long long)(hi-lo));
    fclose(f);
    return 0;
}
