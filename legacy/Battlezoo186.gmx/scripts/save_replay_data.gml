var data = global.replay_control.replay_data_list

var i = 0
var replay_read = file_text_open_read(working_directory + "\replay" + string(i) + ".txt");

while replay_read != -1
{
file_text_close(replay_read)
i += 1;
replay_read = file_text_open_read(working_directory + "\replay" + string(i) + ".txt");
}
//file_text_close(replay_read)
var game_number = i;

replay_write = file_text_open_append(working_directory + "\replay" + string(game_number) + ".txt");

file_text_writeln(replay_write);

for (i=0; i<ds_list_size(data); i+=1)
{
    file_text_write_string(replay_write,ds_list_find_value(data,i))
    file_text_writeln(replay_write);        
};
file_text_write_string(replay_write,"END")
file_text_close(replay_write);

with global.replay_control
{
    //ds_list_destroy(replay_data_list)
    //replay_data_list = ds_list_create()

}



//replay_write = file_text_open_append(working_directory + "\replay" + string(game_number) + ".txt");



/*

var data = global.replay_control.replay_data_list
var replay_number = 0
var file_existing = true
trace ("dfs");
/*
while file_existing = true
{
var file_check = file_text_open_read(working_directory + "\replay" + string(replay_number) + ".txt");

    if file_check != -1
    {
        file_existing = true
        file_text_close(file_check);
        replay_number += 1;
    }
    else 
    {
        file_existing = false;
    }
    
}
/*
//var file = file_text_open_write(working_directory + "\replay" + string(replay_number) + ".txt");
//trace(file);
//var file_check = file_text_open_read(working_directory + "\replay" + string(replay_number) + ".txt");

file = file_text_open_write(working_directory + "\replay.txt");

for (i=0; i<ds_list_size(data); i+=1)
{
    file_text_write_string(file,ds_list_find_value(data,i))
    file_text_writeln(file);  
      
};

file2 = file_text_open_read(working_directory + "\replay.txt")