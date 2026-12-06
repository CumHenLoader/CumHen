#include <stdio.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

/* SLB2 / PS4 PUP inspector
 * Outer container: "SLB2" header at 0x00, entry table at 0x20,
 * stride 0x30, payload stream begins at 0x200.
 * Entry: u32 id, u32 size, u64 reserved, char name[16], pad[16].
 */

#define DATA_START 0x200u

typedef struct {
    uint32_t id;
    uint32_t size;
    uint64_t reserved;
    char     name[17];
    uint64_t offset;
} ent;

static uint32_t rd32(const uint8_t *b)
{
    return (uint32_t)b[0] | (uint32_t)b[1] << 8 |
           (uint32_t)b[2] << 16 | (uint32_t)b[3] << 24;
}

int main(int argc, char **argv)
{
    if (argc < 2) {
        fprintf(stderr, "usage: %s <PS4UPDATE.PUP> [--dump-entry N out.bin]\n", argv[0]);
        return 1;
    }

    FILE *f = fopen(argv[1], "rb");
    if (!f) { perror("fopen"); return 1; }

    fseek(f, 0, SEEK_END);
    long fsz = ftell(f);
    fseek(f, 0, SEEK_SET);

    uint8_t hdr[DATA_START];
    if (fread(hdr, 1, sizeof(hdr), f) != sizeof(hdr)) {
        fprintf(stderr, "short read\n");
        return 1;
    }

    if (memcmp(hdr, "SLB2", 4) != 0) {
        fprintf(stderr, "not an SLB2 container\n");
        return 1;
    }

    uint32_t ver = rd32(hdr + 4);
    uint32_t cnt = rd32(hdr + 12);
    if (cnt > 16) cnt = 16;

    printf("[SLB2] version=%u entries=%u file=%ld bytes (0x%lX)\n",
           ver, cnt, fsz, fsz);

    ent e[16];
    uint64_t cursor = DATA_START;
    uint64_t total = 0;

    for (uint32_t i = 0; i < cnt; i++) {
        const uint8_t *p = hdr + 0x20 + i * 0x30;
        e[i].id       = rd32(p + 0x00);
        e[i].size     = rd32(p + 0x04);
        e[i].reserved = 0;
        memcpy(e[i].name, p + 0x10, 16);
        e[i].name[16] = 0;
        e[i].offset   = cursor;
        cursor += e[i].size;
        total += e[i].size;
    }

    for (uint32_t i = 0; i < cnt; i++) {
        printf("\n[entry %u]\n  id       = 0x%08X\n  name     = %s\n"
               "  offset   = 0x%llX\n  size     = 0x%X (%u bytes)\n",
               i, e[i].id, e[i].name,
               (unsigned long long)e[i].offset, e[i].size, e[i].size);

        uint8_t sig[16];
        fseek(f, (long)e[i].offset, SEEK_SET);
        if (fread(sig, 1, sizeof(sig), f) == sizeof(sig)) {
            printf("  head16   = ");
            for (int k = 0; k < 16; k++) printf("%02X ", sig[k]);
            printf("\n");
        }
    }

    printf("\n[layout] payload 0x%X..0x%llX (%llu bytes), file 0x%lX\n",
           DATA_START, (unsigned long long)cursor,
           (unsigned long long)total, fsz);
    printf("[check]  %s\n",
           cursor <= (uint64_t)fsz ? "sizes fit inside file" : "SIZE OVERFLOW");

    if (argc == 5 && strcmp(argv[2], "--dump-entry") == 0) {
        uint32_t want = (uint32_t)atoi(argv[3]);
        if (want >= cnt) { fprintf(stderr, "bad entry\n"); return 1; }

        FILE *o = fopen(argv[4], "wb");
        if (!o) { perror("fopen out"); return 1; }

        uint8_t buf[1 << 16];
        uint64_t left = e[want].size;
        fseek(f, (long)e[want].offset, SEEK_SET);
        while (left) {
            size_t n = left > sizeof(buf) ? sizeof(buf) : (size_t)left;
            if (fread(buf, 1, n, f) != n) break;
            fwrite(buf, 1, n, o);
            left -= n;
        }
        fclose(o);
        printf("[dump] wrote %u bytes to %s\n", e[want].size, argv[4]);
    }

    fclose(f);
    return 0;
}
