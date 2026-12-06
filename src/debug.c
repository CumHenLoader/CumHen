#include "cumhen.h"

extern uint64_t off_target_id;
extern uint64_t off_qa_flags;

void ch_unlock_debug(void)
{
    /*
     * Set the kernel debug flags so the PS4 debug menu appears.
     * Offsets resolved by stage1 from the firmware's target_id table.
     */
    uint32_t dbg = 0x00000001;
    ch_kwrite(off_qa_flags, &dbg, sizeof(dbg));
    g_ch.debug_unlocked = 1;
}

void ch_spoof_qa(void)
{
    /* spoof "QA Mode" flag so retail units accept debug PKGs */
    uint64_t qa = 0x1;
    ch_kwrite(off_target_id, &qa, sizeof(qa));
}

void ch_log(const char *fmt, ...)
{
    /* stage2 has no libc; thunk to the kernel's printf via kcall */
    uint64_t args[2] = { (uint64_t)(uintptr_t)fmt, 0 };
    uint64_t ret = 0;
    ch_kcall(0, args, 2, &ret);
}
