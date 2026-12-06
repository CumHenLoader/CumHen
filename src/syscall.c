#include "cumhen.h"

/*
 * sysent entries on FreeBSD/PS4 are 32 bytes:
 *   sy_call      (8)  function pointer
 *   sy_arg_bytes (4)
 *   sy_flags     (4)
 *   sy_auevent   (8)
 *   sy_thrcnt    (4)  refcount
 *   pad          (4)
 */
#define SYSENT_SIZE 32
#define OFF_SY_CALL 0
#define OFF_SY_THRCNT 24

int ch_patch_syscall(int num, uint64_t new_fn, uint64_t *old_fn)
{
    uint64_t ent = g_ch.sysent + (uint64_t)num * SYSENT_SIZE;
    uint64_t cur;

    if (ch_kread(ent + OFF_SY_CALL, &cur, sizeof(cur)) != 0)
        return -1;

    if (old_fn)
        *old_fn = cur;

    /* write new handler and pin the refcount so it is not GC'd */
    if (ch_kwrite(ent + OFF_SY_CALL, &new_fn, sizeof(new_fn)) != 0)
        return -1;

    uint32_t pinned = 0x7fffffff;
    ch_kwrite(ent + OFF_SY_THRCNT, &pinned, sizeof(pinned));
    return 0;
}

/*
 * Sandbox escape: clear the process jail pointer and raise credentials.
 * Offsets are firmware-dependent and must be resolved by stage1.
 */
extern uint64_t off_proc_jail;
extern uint64_t off_proc_cred;
extern uint64_t off_ucred_uid;

int ch_escape_sandbox(void)
{
    uint64_t self = 0;

    /* sy_getpid(0) returns curproc through the stage1 shim */
    if (ch_kcall(0, NULL, 0, &self) != 0 || !self)
        return -1;

    uint64_t zero[4] = {0};
    ch_kwrite(self + off_proc_jail, zero, sizeof(uint64_t));

    uint64_t cred = 0;
    if (ch_kread(self + off_proc_cred, &cred, sizeof(cred)) == 0 && cred) {
        uint32_t root = 0;
        ch_kwrite(cred + off_ucred_uid, &root, sizeof(root));
    }

    g_ch.sandbox_escaped = 1;
    return 0;
}

/*
 * Redirect the mount syscall so unsigned PKGs install.
 * The replacement handler lives in stage2 and is passed in by the loader.
 */
extern int ch_mount_hook(uint64_t *args);
static uint64_t g_orig_mount;

int ch_hook_mount(void)
{
    return ch_patch_syscall(476, (uint64_t)&ch_mount_hook, &g_orig_mount);
}
