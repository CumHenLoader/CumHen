import struct, capstone
p = r'C:\Users\caleb\Downloads\CumHen\Leaked New Pup\kernel-14.04.bin'
base = 0xffffffffca688000
f = open(p, 'rb')

def dis(rva, size=0x180):
    f.seek(rva)
    code = f.read(size)
    md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_64)
    md.detail = False
    print(f'--- {base+rva:#x} (rva {rva:#x}) ---')
    for i in md.disasm(code, base + rva):
        print(f'{i.address:#x}: {i.bytes.hex():<24} {i.mnemonic} {i.op_str}')

dis(0x11f6e0, 0x200)
