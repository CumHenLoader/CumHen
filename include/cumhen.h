#ifndef CUMHEN_H
#define CUMHEN_H

#include <stdint.h>
#include <stddef.h>

#define CH_ABI_VERSION 1

/* ---- kernel read/write primitive provided by stage1 ---- */
typedef struct {
    int  (*kread)(uint64_t addr, void *buf, size_t len);
    int  (*kwrite)(uint64_t addr, const void *buf, size_t len);
    int  (*kcall)(uint64_t fn, uint64_t *args, int nargs, uint64_t *ret);
    uint64_t kaslr_slide;
} ch_prim_t;

/* ---- HEN runtime state ---- */
typedef struct {
    ch_prim_t   prim;
    uint64_t    kernel_base;
    uint64_t    sysent;          /* syscall table */
    int         sandbox_escaped;
    int         debug_unlocked;
    int         payload_count;
} ch_ctx_t;

extern ch_ctx_t g_ch;

/* kern.c */
int      ch_kread(uint64_t addr, void *buf, size_t len);
int      ch_kwrite(uint64_t addr, const void *buf, size_t len);
int      ch_kcall(uint64_t fn, uint64_t *args, int nargs, uint64_t *ret);
uint64_t ch_kbase(void);

/* syscall.c */
int ch_patch_syscall(int num, uint64_t new_fn, uint64_t *old_fn);
int ch_escape_sandbox(void);
int ch_hook_mount(void);

/* payload.c */
typedef struct {
    uint64_t entry;
    uint64_t stack_size;
    uint64_t argc;
    uint64_t argv;
} ch_payload_t;

int ch_load_elf(const void *data, size_t len);
int ch_run_payload(const ch_payload_t *p);

/* debug.c */
void ch_unlock_debug(void);
void ch_spoof_qa(void);
void ch_log(const char *fmt, ...);

/* syscall numbers (FreeBSD 9/11 PS4) */
#define SYS_DYNLIB_LOAD      594
#define SYS_DYNLIB_DLSYM     591
#define SYS_MMAP             477
#define SYS_THR_NEW          455
#define SYS_RTPRIO           283

#endif
