import Daftar, { type Cari } from './Daftar'
export default function Halaman({ searchParams }: { searchParams: Cari }) {
  return <Daftar jenis="beli" searchParams={searchParams} />
}
