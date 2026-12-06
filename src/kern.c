#include "cumhen.h"

ch_ctx_t g_ch;

int ch_kread(uint64_t addr, void *buf, size_t len)
{
    if (!g_ch.prim.kread)
        return -1;
    return g_ch.prim.kread(addr, buf, len);
}

int ch_kwrite(uint64_t addr, const void *buf, size_t len)
{
    if (!g_ch.prim.kwrite)
        return -1;
    return g_ch.prim.kwrite(addr, buf, len);
}

int ch_kcall(uint64_t fn, uint64_t *args, int nargs, uint64_t *ret)
{
    if (!g_ch.prim.kcall)
        return -1;
    return g_ch.prim.kcall(fn, args, nargs, ret);
}

uint64_t ch_kbase(void)
{
    return g_ch.kernel_base;
}
