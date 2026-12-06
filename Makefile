# CumHen build system
# stage2 = HEN runtime (always builds)
# stage1 = vector-specific bootstrap (builds only when a vector is configured)

CC      ?= clang
CFLAGS  ?= -O2 -Wall -Wextra -fPIC -Iinclude
LDFLAGS ?= -nostdlib -Wl,-T,linker/stage2.ld

BUILD   := build
SRC     := src
HDR     := include

STAGE2_SRC := \
	$(SRC)/hen.c \
	$(SRC)/kern.c \
	$(SRC)/syscall.c \
	$(SRC)/payload.c \
	$(SRC)/debug.c

STAGE2_OBJ := $(patsubst $(SRC)/%.c,$(BUILD)/%.o,$(STAGE2_SRC))

.PHONY: all stage2 vector clean

all: stage2

$(BUILD):
	@mkdir -p $(BUILD)

$(BUILD)/%.o: $(SRC)/%.c | $(BUILD)
	$(CC) $(CFLAGS) -c $< -o $@

stage2: $(BUILD)/stage2.bin

$(BUILD)/stage2.bin: $(STAGE2_OBJ) | $(BUILD)
	$(CC) $(CFLAGS) $(LDFLAGS) $(STAGE2_OBJ) -o $@
	@echo "[+] stage2.bin built: $$(wc -c < $@) bytes"

# stage1 only exists when include/vector.h has a real primitive
vector:
	@test -f include/vector.h || (echo "[!] no vector configured"; exit 1)
	$(MAKE) -C stage1

clean:
	rm -rf $(BUILD)
