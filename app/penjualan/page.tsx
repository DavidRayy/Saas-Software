import Daftar, { type Cari } from '../pembelian/Daftar'
export default function Halaman({ searchParams }: { searchParams: Cari }) {
  return <Daftar jenis="jual" searchParams={searchParams} />
}
