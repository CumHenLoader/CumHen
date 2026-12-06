import struct, sys, capstone

path = r'C:\Users\caleb\Downloads\CumHen\Leaked New Pup\kernel-14.04.bin'
base = 0xffffffffca688000
sysent = 0x1102b70
entry = 0x30
data = open(path, 'rb').read()

md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_64)

ids = [int(x, 0) for x in sys.argv[1:]] or [0x1b0, 0x278, 0x279, 0x296, 0x298]

def dis(rva, size=0x120):
    print(f'--- disasm at {base+rva:#x} (rva {rva:#x}) ---')
    for i in md.disasm(data[rva:rva+size], base + rva):
        print(f'{i.address:#x}: {i.bytes.hex():<24} {i.mnemonic} {i.op_str}')

for sid in ids:
    off = sysent + sid * entry
    narg = struct.unpack_from('<I', data, off)[0]
    call = struct.unpack_from('<Q', data, off + 8)[0]
    thrcnt = struct.unpack_from('<I', data, off + 0x2c)[0]
    print(f'syscall {sid:#x}: rva {off:#x} narg {narg} thrcnt {thrcnt} call {call:#x} rva {call-base:#x}')
    if base <= call < base + len(data):
        dis(call - base, 0x100)
    print()
