#include "cumhen.h"

/*
 * CumHen stage2 entry. Called by stage1 once a kernel R/W primitive
 * is established. Order matters: escape sandbox before touching sysents,
 * patch syscalls before loading payloads.
 */

int ch_main(void)
{
    ch_log("[CumHen] stage2 entry, prim=%p\n", (void *)&g_ch.prim);

    if (!g_ch.prim.kread || !g_ch.prim.kwrite) {
        ch_log("[CumHen] no kernel primitive, abort\n");
        return -1;
    }

    g_ch.kernel_base = ch_kbase();
    ch_log("[CumHen] kernel base = 0x%llx\n", (unsigned long long)g_ch.kernel_base);

    if (ch_escape_sandbox() != 0) {
        ch_log("[CumHen] sandbox escape failed\n");
        return -1;
    }
    ch_log("[CumHen] sandbox escaped\n");

    ch_unlock_debug();
    ch_spoof_qa();
    ch_log("[CumHen] debug menu unlocked\n");

    if (ch_hook_mount() != 0)
        ch_log("[CumHen] mount hook failed (non-fatal)\n");
    else
        ch_log("[CumHen] mount hook installed\n");

    ch_log("[CumHen] ready. CumHen v%d\n", CH_ABI_VERSION);
    return 0;
}
