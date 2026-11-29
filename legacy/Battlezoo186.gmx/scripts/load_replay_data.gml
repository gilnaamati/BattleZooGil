var file_name = argument0

var list = ds_list_create();

var replay_read = file_text_open_read(working_directory + "\" + file_name + ".txt")

var r_string = "";

while r_string != "END" 
{
    r_string = file_text_read_string(replay_read)
    ds_list_add(list, r_string);
    file_text_readln(replay_read);
    trace(r_string)
}

file_text_close(replay_read);

return list; 