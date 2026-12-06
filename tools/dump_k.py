import struct, capstone, sys

path = r'C:\Users\caleb\Downloads\CumHen\Leaked New Pup\kernel-14.04.bin'
base = 0xffffffffca688000
data = open(path, 'rb').read()

def dis(rva, size=0x100):
    md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_64)
    for i in md.disasm(data[rva:rva+size], base + rva):
        print(f'{i.address:#x}: {i.bytes.hex():<24} {i.mnemonic} {i.op_str}')

if __name__ == '__main__':
    rva = int(sys.argv[1], 0)
    size = int(sys.argv[2], 0) if len(sys.argv) > 2 else 0x100
    dis(rva, size)
