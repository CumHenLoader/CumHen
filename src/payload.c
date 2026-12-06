#include "cumhen.h"

/* minimal ELF64 header */
typedef struct {
    uint8_t  e_ident[16];
    uint16_t e_type;
    uint16_t e_machine;
    uint32_t e_version;
    uint64_t e_entry;
    uint64_t e_phoff;
    uint64_t e_shoff;
    uint32_t e_flags;
    uint16_t e_ehsize;
    uint16_t e_phentsize;
    uint16_t e_phnum;
    uint16_t e_shentsize;
    uint16_t e_shnum;
    uint16_t e_shstrndx;
} elf64_hdr;

typedef struct {
    uint32_t p_type;
    uint32_t p_flags;
    uint64_t p_offset;
    uint64_t p_vaddr;
    uint64_t p_paddr;
    uint64_t p_filesz;
    uint64_t p_memsz;
    uint64_t p_align;
} elf64_phdr;

#define PT_LOAD 1
#define PF_X 1
#define PF_W 2
#define PF_R 4

int ch_load_elf(const void *data, size_t len)
{
    const elf64_hdr *h = data;

    if (len < sizeof(*h) || h->e_ident[0] != 0x7f || h->e_ident[1] != 'E')
        return -1;
    if (h->e_machine != 0x3e) /* x86-64 */
        return -1;
    if (h->e_phoff + (uint64_t)h->e_phnum * sizeof(elf64_phdr) > len)
        return -1;

    const elf64_phdr *ph = (const void *)((const uint8_t *)data + h->e_phoff);
    for (int i = 0; i < h->e_phnum; i++) {
        if (ph[i].p_type != PT_LOAD)
            continue;
        if (ph[i].p_offset + ph[i].p_filesz > len)
            return -1;

        /* map at requested vaddr using the HEN'd mmap syscall */
        uint64_t args[6] = {
            ph[i].p_vaddr, ph[i].p_memsz, PF_R | PF_W | PF_X,
            0x1002 /* MAP_PRIVATE|MAP_ANON */, (uint64_t)-1, 0
        };
        uint64_t base = 0;
        if (ch_kcall(SYS_MMAP, args, 6, &base) != 0)
            return -1;

        const uint8_t *src = (const uint8_t *)data + ph[i].p_offset;
        uint8_t *dst = (uint8_t *)(uintptr_t)ph[i].p_vaddr;
        for (uint64_t b = 0; b < ph[i].p_filesz; b++)
            dst[b] = src[b];
        for (uint64_t b = ph[i].p_filesz; b < ph[i].p_memsz; b++)
            dst[b] = 0;
    }

    g_ch.payload_count++;
    return (int)h->e_entry;
}

int ch_run_payload(const ch_payload_t *p)
{
    if (!p || !p->entry)
        return -1;

    uint64_t args[4] = { p->argc, p->argv, 0, 0 };
    uint64_t ret = 0;
    return ch_kcall(p->entry, args, 4, &ret);
}
